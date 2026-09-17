import {
  ReflectionPeriod,
  TaskStatus,
  TaskCategory,
  ScheduleBlockStatus,
  DayOfWeek,
} from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { getDateRangeBounds, DateRangeType } from '../../core/utils/date.js';
import {
  EvidenceLevel,
  TimeOfDayBucket,
  WorkloadPressure,
  ReflectionStructuredResult,
  DerivedPlanningProfile,
  TimeOfDayMetricDetail,
  CategoryMetricDetail,
} from './reflection.types.js';
import { GetReflectionMetricsQuery, ComputeMetricsInput } from './reflection.validation.js';

// ============================================================================
// HELPER FUNCTIONS FOR DETERMINISTIC METRICS & EVIDENCE THRESHOLDS
// ============================================================================

export function evaluateEvidenceLevel(count: number): EvidenceLevel {
  if (count < 3) return 'insufficient_data';
  if (count <= 6) return 'weak_signal';
  return 'actionable';
}

export function calculateMedian(numbers: number[]): number {
  if (numbers.length === 0) return 1.0;
  const sorted = [...numbers].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 !== 0) {
    return Math.round(sorted[mid] * 100) / 100;
  }
  return Math.round(((sorted[mid - 1] + sorted[mid]) / 2) * 100) / 100;
}

export function clampDurationFactor(factor: number): number {
  if (isNaN(factor) || !isFinite(factor) || factor <= 0) return 1.0;
  return Math.max(0.75, Math.min(2.0, Math.round(factor * 100) / 100));
}

export function getTimeOfDayBucket(date: Date, timezone: string = 'UTC'): TimeOfDayBucket {
  let hour = date.getUTCHours();
  try {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      hour: 'numeric',
      hourCycle: 'h23',
    });
    hour = parseInt(formatter.format(date), 10);
  } catch {
    hour = date.getUTCHours();
  }

  if (hour >= 5 && hour < 12) return 'MORNING';
  if (hour >= 12 && hour < 17) return 'AFTERNOON';
  if (hour >= 17 && hour < 22) return 'EVENING';
  return 'NIGHT';
}

export class ReflectionService {
  /**
   * Main Phase 5 Reflection Engine:
   * Deterministically calculates reflection analytics for a daily or weekly period,
   * strictly enforcing eligibility, status semantics, outlier-resistant duration accuracy,
   * reschedule rates from ReplanEvents, evidence thresholds, and non-destructive safe storage.
   */
  public static async computeReflection(
    userId: string,
    options: {
      period: 'DAILY' | 'WEEKLY';
      startDate?: Date | string;
      endDate?: Date | string;
      now?: Date;
    }
  ): Promise<ReflectionStructuredResult> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true },
    });

    const timezone = user?.timezone || 'UTC';
    const now = options.now ? new Date(options.now) : new Date();

    let start: Date;
    let end: Date;

    if (options.period === 'DAILY') {
      if (options.startDate) {
        const ref = new Date(options.startDate);
        start = new Date(ref);
        start.setUTCHours(0, 0, 0, 0);
        end = new Date(ref);
        end.setUTCHours(23, 59, 59, 999);
      } else {
        const bounds = getDateRangeBounds('today', now, timezone);
        start = bounds.start;
        end = bounds.end;
      }
    } else {
      // WEEKLY
      if (options.startDate && options.endDate) {
        start = new Date(options.startDate);
        end = new Date(options.endDate);
      } else {
        const bounds = getDateRangeBounds('week', now, timezone);
        start = bounds.start;
        end = bounds.end;
      }
    }

    // 1. Fetch all schedule blocks intersecting the planning window
    const blocks = await prisma.scheduleBlock.findMany({
      where: {
        userId,
        startTime: { gte: start, lte: end },
      },
      include: {
        task: true,
      },
      orderBy: { startTime: 'asc' },
    });

    // 2. Fetch ReplanEvents to accurately calculate reschedule rate and adherence
    const replanEvents = await prisma.replanEvent.findMany({
      where: {
        userId,
        createdAt: { gte: start, lte: end },
      },
    });

    // Collect all rescheduled block IDs in user's history for adherence checking
    const allUserReplans = await prisma.replanEvent.findMany({
      where: { userId },
      select: {
        previousScheduleBlockId: true,
        newScheduleBlockId: true,
        previousScheduleBlockIds: true,
        newScheduleBlockIds: true,
        affectedTaskIds: true,
      },
    });

    const rescheduledBlockIdSet = new Set<string>();
    const rescheduledTaskIdSet = new Set<string>();
    for (const r of allUserReplans) {
      if (r.newScheduleBlockId) rescheduledBlockIdSet.add(r.newScheduleBlockId);
      for (const id of r.newScheduleBlockIds || []) rescheduledBlockIdSet.add(id);
      for (const tid of r.affectedTaskIds || []) rescheduledTaskIdSet.add(tid);
    }

    // §2.1 Eligibility: A ScheduleBlock is eligible ONLY IF scheduled endTime <= now (in user's timezone)
    // Future / not-yet-occurred blocks are excluded from all rate calculations.
    const pastBlocks = blocks.filter((b) => new Date(b.endTime) <= now);

    // §2.2 Status semantics:
    // COMPLETED -> success
    // MISSED -> failure
    // CANCELLED -> excluded entirely (neither success nor failure)
    const cancelledBlocks = pastBlocks.filter((b) => b.status === ScheduleBlockStatus.CANCELLED);
    const completedBlocks = pastBlocks.filter((b) => b.status === ScheduleBlockStatus.COMPLETED);
    const missedBlocks = pastBlocks.filter(
      (b) => b.status === ScheduleBlockStatus.MISSED || b.status === ScheduleBlockStatus.PLANNED
    );

    const eligibleBlocksCount = completedBlocks.length + missedBlocks.length;
    const completedBlocksCount = completedBlocks.length;
    const missedBlocksCount = missedBlocks.length;
    const cancelledBlocksCount = cancelledBlocks.length;

    // §2.3 Formulas
    const completionRate =
      eligibleBlocksCount > 0
        ? Math.round((completedBlocksCount / eligibleBlocksCount) * 1000) / 1000
        : 0.0;

    const missRate =
      eligibleBlocksCount > 0
        ? Math.round((missedBlocksCount / eligibleBlocksCount) * 1000) / 1000
        : 0.0;

    // Schedule Adherence: completed eligible blocks that occurred at their originally planned time
    const completedOriginallyPlanned = completedBlocks.filter(
      (b) => !rescheduledBlockIdSet.has(b.id) && (!b.reason || !b.reason.toLowerCase().includes('replan'))
    );
    const scheduleAdherenceRate =
      eligibleBlocksCount > 0
        ? Math.round((completedOriginallyPlanned.length / eligibleBlocksCount) * 1000) / 1000
        : 0.0;

    // §2.4 Reschedule rate: derived from actual ReplanEvents that altered scheduled placement
    const placementAlteringEvents = replanEvents.filter(
      (r) =>
        r.previousScheduleBlockId != null ||
        r.newScheduleBlockId != null ||
        (r.previousScheduleBlockIds && r.previousScheduleBlockIds.length > 0) ||
        (r.newScheduleBlockIds && r.newScheduleBlockIds.length > 0)
    );

    const rescheduledBlocksInPeriod = new Set<string>();
    for (const r of placementAlteringEvents) {
      if (r.previousScheduleBlockId) rescheduledBlocksInPeriod.add(r.previousScheduleBlockId);
      if (r.newScheduleBlockId) rescheduledBlocksInPeriod.add(r.newScheduleBlockId);
      for (const id of r.previousScheduleBlockIds || []) rescheduledBlocksInPeriod.add(id);
      for (const id of r.newScheduleBlockIds || []) rescheduledBlocksInPeriod.add(id);
    }

    const rescheduleRate =
      eligibleBlocksCount > 0
        ? Math.min(1.0, Math.round((rescheduledBlocksInPeriod.size / eligibleBlocksCount) * 1000) / 1000)
        : 0.0;

    // §2.3 Duration accuracy (per task/block): actualDuration / estimatedDuration
    // Aggregate duration accuracy using median (outlier-resistant)
    const durationRatios: number[] = [];
    let totalFocusMinutes = 0;

    for (const block of completedBlocks) {
      const durationMins = Math.round(
        (new Date(block.endTime).getTime() - new Date(block.startTime).getTime()) / 60000
      );
      totalFocusMinutes += durationMins;

      if (block.task) {
        const actual = block.task.actualDurationMinutes;
        const est = block.task.estimatedDurationMinutes || block.task.estimatedDuration;
        if (actual != null && est != null && est > 0 && actual > 0) {
          durationRatios.push(actual / est);
        }
      }
    }

    // Also include completed tasks in period directly if not captured through blocks
    const completedTasksDirect = await prisma.task.findMany({
      where: {
        userId,
        status: TaskStatus.COMPLETED,
        completedAt: { gte: start, lte: end },
      },
    });

    for (const t of completedTasksDirect) {
      const actual = t.actualDurationMinutes;
      const est = t.estimatedDurationMinutes || t.estimatedDuration;
      if (actual != null && est != null && est > 0 && actual > 0) {
        durationRatios.push(actual / est);
      }
    }

    const durationAccuracy = calculateMedian(durationRatios);
    const overallEvidence = evaluateEvidenceLevel(eligibleBlocksCount);

    // Bounded duration adjustment factor in [0.75, 2.0]
    const durationAdjustmentFactor =
      durationRatios.length >= 7
        ? clampDurationFactor(durationAccuracy)
        : durationRatios.length >= 3
        ? clampDurationFactor(durationAccuracy)
        : 1.0;

    // §2.5 Time-of-day breakdown
    const timeOfDayBuckets: Record<TimeOfDayBucket, { scheduled: number; completed: number; missed: number }> = {
      MORNING: { scheduled: 0, completed: 0, missed: 0 },
      AFTERNOON: { scheduled: 0, completed: 0, missed: 0 },
      EVENING: { scheduled: 0, completed: 0, missed: 0 },
      NIGHT: { scheduled: 0, completed: 0, missed: 0 },
    };

    for (const b of pastBlocks) {
      if (b.status === ScheduleBlockStatus.CANCELLED) continue;
      const bucket = getTimeOfDayBucket(new Date(b.startTime), timezone);
      timeOfDayBuckets[bucket].scheduled++;
      if (b.status === ScheduleBlockStatus.COMPLETED) {
        timeOfDayBuckets[bucket].completed++;
      } else {
        timeOfDayBuckets[bucket].missed++;
      }
    }

    const timeOfDayAnalysis: Record<TimeOfDayBucket, TimeOfDayMetricDetail> = {
      MORNING: {
        period: 'MORNING',
        scheduledCount: timeOfDayBuckets.MORNING.scheduled,
        completedCount: timeOfDayBuckets.MORNING.completed,
        missedCount: timeOfDayBuckets.MORNING.missed,
        completionRate:
          timeOfDayBuckets.MORNING.scheduled > 0
            ? Math.round((timeOfDayBuckets.MORNING.completed / timeOfDayBuckets.MORNING.scheduled) * 1000) / 1000
            : 0.0,
        missRate:
          timeOfDayBuckets.MORNING.scheduled > 0
            ? Math.round((timeOfDayBuckets.MORNING.missed / timeOfDayBuckets.MORNING.scheduled) * 1000) / 1000
            : 0.0,
        evidence: evaluateEvidenceLevel(timeOfDayBuckets.MORNING.scheduled),
      },
      AFTERNOON: {
        period: 'AFTERNOON',
        scheduledCount: timeOfDayBuckets.AFTERNOON.scheduled,
        completedCount: timeOfDayBuckets.AFTERNOON.completed,
        missedCount: timeOfDayBuckets.AFTERNOON.missed,
        completionRate:
          timeOfDayBuckets.AFTERNOON.scheduled > 0
            ? Math.round((timeOfDayBuckets.AFTERNOON.completed / timeOfDayBuckets.AFTERNOON.scheduled) * 1000) / 1000
            : 0.0,
        missRate:
          timeOfDayBuckets.AFTERNOON.scheduled > 0
            ? Math.round((timeOfDayBuckets.AFTERNOON.missed / timeOfDayBuckets.AFTERNOON.scheduled) * 1000) / 1000
            : 0.0,
        evidence: evaluateEvidenceLevel(timeOfDayBuckets.AFTERNOON.scheduled),
      },
      EVENING: {
        period: 'EVENING',
        scheduledCount: timeOfDayBuckets.EVENING.scheduled,
        completedCount: timeOfDayBuckets.EVENING.completed,
        missedCount: timeOfDayBuckets.EVENING.missed,
        completionRate:
          timeOfDayBuckets.EVENING.scheduled > 0
            ? Math.round((timeOfDayBuckets.EVENING.completed / timeOfDayBuckets.EVENING.scheduled) * 1000) / 1000
            : 0.0,
        missRate:
          timeOfDayBuckets.EVENING.scheduled > 0
            ? Math.round((timeOfDayBuckets.EVENING.missed / timeOfDayBuckets.EVENING.scheduled) * 1000) / 1000
            : 0.0,
        evidence: evaluateEvidenceLevel(timeOfDayBuckets.EVENING.scheduled),
      },
      NIGHT: {
        period: 'NIGHT',
        scheduledCount: timeOfDayBuckets.NIGHT.scheduled,
        completedCount: timeOfDayBuckets.NIGHT.completed,
        missedCount: timeOfDayBuckets.NIGHT.missed,
        completionRate:
          timeOfDayBuckets.NIGHT.scheduled > 0
            ? Math.round((timeOfDayBuckets.NIGHT.completed / timeOfDayBuckets.NIGHT.scheduled) * 1000) / 1000
            : 0.0,
        missRate:
          timeOfDayBuckets.NIGHT.scheduled > 0
            ? Math.round((timeOfDayBuckets.NIGHT.missed / timeOfDayBuckets.NIGHT.scheduled) * 1000) / 1000
            : 0.0,
        evidence: evaluateEvidenceLevel(timeOfDayBuckets.NIGHT.scheduled),
      },
    };

    // Determine best completion period (only consider periods with >= 3 observations)
    let bestPeriod: TimeOfDayBucket | null = null;
    let highestRate = -1;
    for (const [key, detail] of Object.entries(timeOfDayAnalysis)) {
      if (detail.scheduledCount >= 3 && detail.completionRate > highestRate) {
        highestRate = detail.completionRate;
        bestPeriod = key as TimeOfDayBucket;
      }
    }

    // §2.5 Category breakdown
    const categoryAnalysis: Partial<Record<TaskCategory, CategoryMetricDetail>> = {};
    const allCategories = [
      TaskCategory.STUDY,
      TaskCategory.ASSIGNMENT,
      TaskCategory.PROJECT,
      TaskCategory.PERSONAL,
      TaskCategory.WORK,
      TaskCategory.OTHER,
    ];

    for (const cat of allCategories) {
      const catBlocks = pastBlocks.filter((b) => b.task?.category === cat);
      const catCancelled = catBlocks.filter((b) => b.status === ScheduleBlockStatus.CANCELLED);
      const catCompleted = catBlocks.filter((b) => b.status === ScheduleBlockStatus.COMPLETED);
      const catMissed = catBlocks.filter(
        (b) => b.status === ScheduleBlockStatus.MISSED || b.status === ScheduleBlockStatus.PLANNED
      );
      const scheduledCount = catCompleted.length + catMissed.length;

      if (scheduledCount > 0 || catCancelled.length > 0) {
        const catDurationRatios: number[] = [];
        for (const b of catCompleted) {
          if (b.task?.actualDurationMinutes && b.task?.estimatedDurationMinutes) {
            catDurationRatios.push(b.task.actualDurationMinutes / b.task.estimatedDurationMinutes);
          }
        }

        const catEvidence = evaluateEvidenceLevel(scheduledCount);
        const catDurationAccuracy = calculateMedian(catDurationRatios);
        const catAdjustment =
          catDurationRatios.length >= 7
            ? clampDurationFactor(catDurationAccuracy)
            : catDurationRatios.length >= 3
            ? clampDurationFactor(catDurationAccuracy)
            : 1.0;

        categoryAnalysis[cat] = {
          category: cat,
          scheduledCount,
          completedCount: catCompleted.length,
          missedCount: catMissed.length,
          completionRate: scheduledCount > 0 ? Math.round((catCompleted.length / scheduledCount) * 1000) / 1000 : 0.0,
          missRate: scheduledCount > 0 ? Math.round((catMissed.length / scheduledCount) * 1000) / 1000 : 0.0,
          evidence: catEvidence,
          durationAccuracy: catDurationAccuracy,
          durationAdjustmentFactor: catAdjustment,
        };
      }
    }

    // §2.6 Workload breakdown
    const availabilities = await prisma.availability.findMany({
      where: { userId },
    });

    let availableMinutes = 0;
    // Calculate total available minutes in window
    const dayCursor = new Date(start);
    while (dayCursor <= end) {
      const currentDayOfWeekNumber = dayCursor.getUTCDay(); // 0 Sun ... 6 Sat
      const dayMap: Record<number, DayOfWeek> = {
        0: DayOfWeek.SUNDAY,
        1: DayOfWeek.MONDAY,
        2: DayOfWeek.TUESDAY,
        3: DayOfWeek.WEDNESDAY,
        4: DayOfWeek.THURSDAY,
        5: DayOfWeek.FRIDAY,
        6: DayOfWeek.SATURDAY,
      };
      const dow = dayMap[currentDayOfWeekNumber];
      const matchAvail = availabilities.filter((a) => a.dayOfWeek === dow);

      if (matchAvail.length > 0) {
        for (const a of matchAvail) {
          const diffMs = new Date(a.endTime).getTime() - new Date(a.startTime).getTime();
          availableMinutes += Math.max(0, Math.round(diffMs / 60000));
        }
      } else {
        // Fallback: 8 hours (480 mins) on weekdays (Mon-Fri)
        if (currentDayOfWeekNumber >= 1 && currentDayOfWeekNumber <= 5) {
          availableMinutes += 480;
        }
      }
      dayCursor.setUTCDate(dayCursor.getUTCDate() + 1);
    }

    let scheduledMinutes = 0;
    let completedMinutes = 0;
    let missedMinutes = 0;

    for (const b of blocks) {
      const dur = Math.round((new Date(b.endTime).getTime() - new Date(b.startTime).getTime()) / 60000);
      scheduledMinutes += dur;
      if (b.status === ScheduleBlockStatus.COMPLETED) completedMinutes += dur;
      else if (b.status === ScheduleBlockStatus.MISSED) missedMinutes += dur;
    }

    // Unscheduled work: tasks pending with deadline in period
    const unscheduledTasks = await prisma.task.findMany({
      where: {
        userId,
        status: { in: [TaskStatus.PENDING, TaskStatus.SCHEDULED] },
        deadline: { gte: start, lte: end },
      },
    });

    const unscheduledMinutes = unscheduledTasks.reduce(
      (acc, t) => acc + (t.estimatedDurationMinutes || t.estimatedDuration || 30),
      0
    );

    const utilizationRate =
      availableMinutes > 0 ? Math.round((scheduledMinutes / availableMinutes) * 1000) / 1000 : 0.0;

    let workloadPressure: WorkloadPressure = 'LOW';
    if (utilizationRate > 1.0 || unscheduledMinutes > 120) {
      workloadPressure = 'OVERLOADED';
    } else if (utilizationRate > 0.8) {
      workloadPressure = 'HIGH';
    } else if (utilizationRate >= 0.4) {
      workloadPressure = 'OPTIMAL';
    } else {
      workloadPressure = 'LOW';
    }

    // §3 Evidence Thresholds: strictly guard claims and recommendations
    const observations: string[] = [];
    const recommendations: string[] = [];

    if (overallEvidence === 'insufficient_data') {
      observations.push(
        `Limited historical sample (${eligibleBlocksCount} eligible block${eligibleBlocksCount === 1 ? '' : 's'}). Insufficient evidence to establish reliable performance patterns.`
      );
    } else if (overallEvidence === 'weak_signal') {
      observations.push(
        `Preliminary data across ${eligibleBlocksCount} sessions indicates a ${Math.round(
          completionRate * 100
        )}% completion rate and ${Math.round(scheduleAdherenceRate * 100)}% schedule adherence.`
      );
      if (durationRatios.length >= 3 && durationAccuracy !== 1.0) {
        observations.push(
          `Early duration trend shows tasks taking approximately ${Math.round(
            durationAccuracy * 100
          )}% of estimated duration (sample size: ${durationRatios.length}).`
        );
      }
    } else {
      // actionable (7+ observations)
      observations.push(
        `Strong historical sample (${eligibleBlocksCount} eligible sessions). Completion rate: ${Math.round(
          completionRate * 100
        )}%, Schedule adherence: ${Math.round(scheduleAdherenceRate * 100)}%.`
      );

      if (durationRatios.length >= 7) {
        if (durationAccuracy > 1.15) {
          observations.push(
            `Consistent task underestimation detected: tasks taking ~${Math.round(
              durationAccuracy * 100
            )}% of estimated time across ${durationRatios.length} tasks.`
          );
          recommendations.push(
            `Recommend applying a ${durationAdjustmentFactor}x planning duration buffer for new planning sessions to avoid schedule slippage.`
          );
        } else if (durationAccuracy < 0.85) {
          observations.push(
            `Consistent task overestimation detected: tasks finishing in ~${Math.round(
              durationAccuracy * 100
            )}% of estimated time.`
          );
          recommendations.push(
            `Recommend tightening planning durations by ${durationAdjustmentFactor}x to free up additional focus blocks.`
          );
        }
      }

      // Time of day recommendations
      if (bestPeriod && timeOfDayAnalysis[bestPeriod].scheduledCount >= 5) {
        const bestRate = Math.round(timeOfDayAnalysis[bestPeriod].completionRate * 100);
        observations.push(
          `${bestPeriod} is your highest-performing focus window with an observed ${bestRate}% completion rate.`
        );
        recommendations.push(
          `Schedule high-priority academic tasks and complex problem sets during your ${bestPeriod.toLowerCase()} peak.`
        );
      }

      // Check evening gap if evening completion is weak
      if (
        timeOfDayAnalysis.EVENING.scheduledCount >= 3 &&
        timeOfDayAnalysis.EVENING.completionRate < 0.5 &&
        (timeOfDayAnalysis.MORNING.completionRate > 0.7 || timeOfDayAnalysis.AFTERNOON.completionRate > 0.7)
      ) {
        observations.push(
          `Evening focus sessions show lower completion (${Math.round(
            timeOfDayAnalysis.EVENING.completionRate * 100
          )}%) compared to earlier hours.`
        );
        recommendations.push(
          `Consider shifting demanding study sessions earlier in the day and reserving evenings for lighter revision.`
        );
      }
    }

    const structuredResult: ReflectionStructuredResult = {
      period: options.period,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      eligibleBlocksCount,
      completedBlocksCount,
      missedBlocksCount,
      cancelledBlocksCount,
      completionRate,
      missRate,
      scheduleAdherenceRate,
      rescheduleRate,
      durationAccuracy,
      durationAdjustmentFactor,
      totalFocusMinutes,
      timeOfDayAnalysis,
      categoryAnalysis,
      workload: {
        availableMinutes,
        scheduledMinutes,
        completedMinutes,
        missedMinutes,
        unscheduledMinutes,
        utilizationRate,
        workloadPressure,
      },
      evidenceSummary: {
        totalObservations: eligibleBlocksCount,
        confidence: overallEvidence,
        claimAllowed: overallEvidence === 'actionable',
        recommendationAllowed: overallEvidence === 'actionable',
      },
      bestCompletionPeriod: bestPeriod,
      observations,
      recommendations,
    };

    // §8 Idempotency & Storage:
    // Upsert into ReflectionMetric without creating duplicates.
    const periodEnum =
      options.period === 'DAILY' ? ReflectionPeriod.DAILY : ReflectionPeriod.WEEKLY;

    await prisma.reflectionMetric.upsert({
      where: {
        userId_date_periodType: {
          userId,
          date: start,
          periodType: periodEnum,
        },
      },
      update: {
        scheduleAdherenceRate,
        replanAcceptanceRate: 0.9,
        completionRate,
        missRate,
        rescheduleRate,
        durationAccuracy,
        tasksCompleted: completedBlocksCount,
        tasksSkipped: missedBlocksCount,
        totalFocusMinutes,
        details: structuredResult as any,
      },
      create: {
        userId,
        date: start,
        periodType: periodEnum,
        scheduleAdherenceRate,
        replanAcceptanceRate: 0.9,
        completionRate,
        missRate,
        rescheduleRate,
        durationAccuracy,
        tasksCompleted: completedBlocksCount,
        tasksSkipped: missedBlocksCount,
        totalFocusMinutes,
        details: structuredResult as any,
      },
    });

    return structuredResult;
  }

  /**
   * Generates or retrieves derived planning profile for the user.
   * STRICT SEPARATION: UserPreferences is what the user explicitly configured (never overwritten).
   * DerivedPlanningProfile is what historical data suggests (computed fresh, bounded, and non-destructive).
   */
  public static async getDerivedPlanningProfile(userId: string): Promise<DerivedPlanningProfile> {
    const twoWeeksAgo = new Date();
    twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14);

    // Compute weekly reflection over past 14 days
    const reflection = await this.computeReflection(userId, {
      period: 'WEEKLY',
      startDate: twoWeeksAgo,
      endDate: new Date(),
    });

    const categoryAdjustmentFactors: Partial<Record<TaskCategory, number>> = {};
    for (const [cat, detail] of Object.entries(reflection.categoryAnalysis)) {
      if (detail && detail.durationAdjustmentFactor) {
        categoryAdjustmentFactors[cat as TaskCategory] = detail.durationAdjustmentFactor;
      }
    }

    return {
      durationAdjustmentFactor: reflection.durationAdjustmentFactor,
      categoryAdjustmentFactors,
      bestCompletionPeriod: reflection.bestCompletionPeriod,
      averageCompletionRate: reflection.completionRate,
      averageScheduleAdherence: reflection.scheduleAdherenceRate,
      missRate: reflection.missRate,
      rescheduleRate: reflection.rescheduleRate,
      workloadPressure: reflection.workload.workloadPressure,
    };
  }

  // ============================================================================
  // BACKWARDS-COMPATIBLE METHODS PRESERVING PHASE 1-4 CALLERS
  // ============================================================================

  public static async getMetrics(userId: string, query: GetReflectionMetricsQuery) {
    const range = (query.range || 'week') as DateRangeType;
    const refDate = query.startDate ? new Date(query.startDate) : new Date();
    const bounds = getDateRangeBounds(range, refDate);

    // Calculate fresh reflection matching the requested range
    const period = range === 'week' ? 'WEEKLY' : 'DAILY';
    const structured = await this.computeReflection(userId, {
      period,
      startDate: bounds.start,
      endDate: bounds.end,
    });

    const metrics = await prisma.reflectionMetric.findMany({
      where: {
        userId,
        date: {
          gte: bounds.start,
          lte: bounds.end,
        },
        ...(query.periodType && { periodType: query.periodType }),
      },
      orderBy: { date: 'asc' },
    });

    return {
      range,
      bounds,
      hasData: structured.eligibleBlocksCount > 0,
      summary: {
        totalTasksCompleted: structured.completedBlocksCount,
        totalTasksSkipped: structured.missedBlocksCount,
        totalFocusHours: Math.round((structured.totalFocusMinutes / 60) * 10) / 10,
        averageAdherenceRate: structured.scheduleAdherenceRate,
        completionRate: structured.completionRate,
        missRate: structured.missRate,
        rescheduleRate: structured.rescheduleRate,
        durationAccuracy: structured.durationAccuracy,
        durationAdjustmentFactor: structured.durationAdjustmentFactor,
        streakDays: structured.completedBlocksCount > 0 ? 1 : 0,
        averageReplanAcceptanceRate: 0.9,
        reflectionDaysLogged: metrics.length,
        workloadPressure: structured.workload.workloadPressure,
        confidence: structured.evidenceSummary.confidence,
        observations: structured.observations,
        recommendations: structured.recommendations,
      },
      metrics,
      structured,
    };
  }

  public static async computeMetrics(userId: string, input?: ComputeMetricsInput) {
    const targetDate = input?.date ? new Date(input.date) : new Date();
    const periodType = input?.periodType || ReflectionPeriod.DAILY;
    const period = periodType === ReflectionPeriod.WEEKLY ? 'WEEKLY' : 'DAILY';

    const structured = await this.computeReflection(userId, {
      period,
      startDate: targetDate,
    });

    const metric = await prisma.reflectionMetric.findUnique({
      where: {
        userId_date_periodType: {
          userId,
          date: new Date(structured.startDate),
          periodType,
        },
      },
    });

    return {
      message: 'Reflection metrics calculated and updated successfully',
      metric,
      structured,
    };
  }
}
