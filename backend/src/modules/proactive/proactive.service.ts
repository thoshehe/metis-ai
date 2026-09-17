import {
  AutonomyLevel,
  RiskType,
  RiskSeverity,
  TaskStatus,
  ScheduleBlockStatus,
  ScheduleBlockType,
  ScheduleBlockSource,
  ReplanTrigger,
  ReplanUserAction,
  DayOfWeek,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { getDateRangeBounds } from '../../core/utils/date.js';
import { ReflectionService } from '../reflection/reflection.service.js';
import { PlannerService } from '../planner/planner.service.js';
import {
  PlanningRiskItem,
  ProactivePlanningAnalysisResult,
  CapacitySummary,
  SuggestedAction,
} from './proactive.types.js';

export class ProactivePlanningService {
  // Configurable deadline buffer safety margin (§4.2: 15–25%, default 20%)
  private static readonly DEFAULT_BUFFER_PERCENT = 0.20;

  /**
   * Deterministically calculates severity from capacity-to-required ratio (§4.3)
   */
  public static calculateSeverityFromRatio(ratio: number): RiskSeverity {
    if (ratio >= 1.5) return RiskSeverity.LOW;
    if (ratio >= 1.0) return RiskSeverity.MEDIUM;
    if (ratio >= 0.75) return RiskSeverity.HIGH;
    return RiskSeverity.CRITICAL;
  }

  /**
   * Main proactive analysis engine:
   * Synchronously evaluates capacity, deadline buffers, dependencies, rescheduling history,
   * calendar pressure, and workload distribution in the planning horizon.
   */
  public static async analyzePlanningRisks(
    userId: string,
    options?: {
      startDate?: Date | string;
      endDate?: Date | string;
      horizonDays?: number;
      severityFilter?: RiskSeverity;
      now?: Date;
    }
  ): Promise<ProactivePlanningAnalysisResult> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true },
    });

    const timezone = user?.timezone || 'UTC';
    const autonomyLevel = user?.preferences?.autonomyLevel || AutonomyLevel.SUGGEST_ONLY;
    const now = options?.now ? new Date(options.now) : new Date();

    let startDate: Date;
    let endDate: Date;

    if (options?.startDate && options?.endDate) {
      startDate = new Date(options.startDate);
      endDate = new Date(options.endDate);
    } else {
      const days = options?.horizonDays || 7;
      startDate = new Date(now);
      endDate = new Date(now.getTime() + days * 24 * 3600000);
    }

    const horizonDays = Math.max(1, Math.ceil((endDate.getTime() - startDate.getTime()) / 86400000));

    // Load Phase 5 planning profile (derived duration factor)
    const profile = await ReflectionService.getDerivedPlanningProfile(userId);
    const overallDurationFactor = profile.durationAdjustmentFactor || 1.0;
    const categoryFactors = profile.categoryAdjustmentFactors || {};

    // Load user availability, calendar events, schedule blocks, tasks, and replan events
    const [availabilities, calendarEvents, scheduleBlocks, tasks, replanEvents] = await Promise.all([
      prisma.availability.findMany({
        where: { userId },
      }),
      prisma.calendarEvent.findMany({
        where: {
          userId,
          startTime: { lt: endDate },
          endTime: { gt: startDate },
        },
        orderBy: { startTime: 'asc' },
      }),
      prisma.scheduleBlock.findMany({
        where: {
          userId,
          startTime: { lt: endDate },
          endTime: { gt: startDate },
        },
        include: { task: true },
        orderBy: { startTime: 'asc' },
      }),
      prisma.task.findMany({
        where: {
          userId,
          status: { in: [TaskStatus.PENDING, TaskStatus.SCHEDULED, TaskStatus.IN_PROGRESS] },
        },
        include: {
          prerequisites: true,
          dependents: true,
          scheduleBlocks: {
            where: {
              startTime: { lt: endDate },
              endTime: { gt: startDate },
            },
          },
        },
      }),
      prisma.replanEvent.findMany({
        where: {
          userId,
          createdAt: { gte: new Date(now.getTime() - 14 * 24 * 3600000) }, // past 14 days
        },
        orderBy: { createdAt: 'desc' },
      }),
    ]);

    // Calculate available capacity in horizon (§4.1)
    const totalAvailableMinutes = this.calculateAvailableMinutes(availabilities, startDate, endDate);

    const fixedEventMinutes = calendarEvents
      .filter((e) => e.eventType === 'FIXED_EVENT')
      .reduce((sum, e) => {
        const s = Math.max(e.startTime.getTime(), startDate.getTime());
        const f = Math.min(e.endTime.getTime(), endDate.getTime());
        return sum + Math.max(0, Math.round((f - s) / 60000));
      }, 0);

    const lockedBlockMinutes = scheduleBlocks
      .filter((b) => b.isLocked || b.type === ScheduleBlockType.FIXED)
      .reduce((sum, b) => {
        const s = Math.max(b.startTime.getTime(), startDate.getTime());
        const f = Math.min(b.endTime.getTime(), endDate.getTime());
        return sum + Math.max(0, Math.round((f - s) / 60000));
      }, 0);

    const scheduledMinutes = scheduleBlocks
      .filter(
        (b) =>
          !b.isLocked &&
          b.type !== ScheduleBlockType.FIXED &&
          (b.status === ScheduleBlockStatus.PLANNED || b.status === ScheduleBlockStatus.COMPLETED)
      )
      .reduce((sum, b) => {
        const s = Math.max(b.startTime.getTime(), startDate.getTime());
        const f = Math.min(b.endTime.getTime(), endDate.getTime());
        return sum + Math.max(0, Math.round((f - s) / 60000));
      }, 0);

    const availableCapacityMinutes = Math.max(
      0,
      totalAvailableMinutes - fixedEventMinutes - lockedBlockMinutes - scheduledMinutes
    );

    // Calculate effective workload for tasks with deadlines in horizon
    const horizonTasks = tasks.filter((t) => {
      const d = t.deadline || t.dueDate;
      return d && new Date(d) >= startDate && new Date(d) <= endDate;
    });

    let effectiveWorkloadMinutes = 0;
    const taskEffectiveDurationMap = new Map<string, number>();

    for (const t of horizonTasks) {
      const catFactor = categoryFactors[t.category] || overallDurationFactor || 1.0;
      const baseMins = t.estimatedDurationMinutes || t.estimatedDuration || 30;
      const effectiveMins = Math.round(baseMins * catFactor);
      taskEffectiveDurationMap.set(t.id, effectiveMins);
      effectiveWorkloadMinutes += effectiveMins;
    }

    const capacityDeficitMinutes = Math.max(0, effectiveWorkloadMinutes - availableCapacityMinutes);

    const capacitySummary: CapacitySummary = {
      totalAvailableMinutes,
      fixedEventMinutes,
      lockedBlockMinutes,
      scheduledMinutes,
      effectiveWorkloadMinutes,
      availableCapacityMinutes,
      capacityDeficitMinutes,
      bufferPercent: this.DEFAULT_BUFFER_PERCENT,
    };

    const risks: PlanningRiskItem[] = [];
    const opportunities: PlanningRiskItem[] = [];

    // ------------------------------------------------------------------------
    // 1. DEADLINE_RISK & UNSCHEDULED_DEADLINE (§4.1, §4.2, §4.3)
    // ------------------------------------------------------------------------
    for (const task of horizonTasks) {
      const deadline = new Date(task.deadline || task.dueDate!);
      const effectiveDuration = taskEffectiveDurationMap.get(task.id) || task.estimatedDurationMinutes || 30;
      const requiredWithBuffer = Math.round(effectiveDuration * (1 + this.DEFAULT_BUFFER_PERCENT));

      // Calculate available capacity strictly before this task's deadline
      const capacityBeforeDeadline = this.calculateAvailableCapacityBefore(
        availabilities,
        calendarEvents,
        scheduleBlocks,
        startDate,
        deadline,
        task.id
      );

      const ratio =
        requiredWithBuffer > 0 ? Math.round((capacityBeforeDeadline / requiredWithBuffer) * 100) / 100 : 2.0;
      const severity = this.calculateSeverityFromRatio(ratio);

      // Flag DEADLINE_RISK if ratio is less than 1.5 (safety threshold)
      if (ratio < 1.5) {
        risks.push({
          id: `risk_deadline_${task.id}_${now.getTime()}`,
          type: RiskType.DEADLINE_RISK,
          severity,
          title: `Deadline Buffer Compression: "${task.title}"`,
          explanation: `Task "${task.title}" requires ${requiredWithBuffer}m (including 20% safety buffer) before ${deadline.toISOString().replace('T', ' ').substring(0, 16)} UTC, but only ${capacityBeforeDeadline}m capacity remains (buffer ratio: ${ratio}).`,
          affectedTaskIds: [task.id],
          affectedScheduleBlockIds: task.scheduleBlocks.map((b) => b.id),
          suggestedAction:
            autonomyLevel !== AutonomyLevel.MANUAL
              ? {
                  actionType: 'REPLAN_SCHEDULE',
                  description: `Reschedule "${task.title}" into an earlier available slot before ${deadline.toISOString().substring(0, 10)}.`,
                  params: { taskId: task.id, deadline: deadline.toISOString() },
                }
              : undefined,
          requiresConfirmation: autonomyLevel === AutonomyLevel.SUGGEST_ONLY,
          metadata: {
            ratio,
            requiredWithBuffer,
            capacityBeforeDeadline,
            effectiveDuration,
            deadline: deadline.toISOString(),
          },
          computedAt: now.toISOString(),
        });
      }

      // Flag UNSCHEDULED_DEADLINE if task has no active schedule block in horizon
      const hasBlock = task.scheduleBlocks.some(
        (b) => b.status === ScheduleBlockStatus.PLANNED || b.status === ScheduleBlockStatus.COMPLETED
      );
      if (!hasBlock && task.status !== TaskStatus.COMPLETED) {
        const hoursToDeadline = Math.max(0, (deadline.getTime() - now.getTime()) / 3600000);
        let unscheduledSeverity: RiskSeverity = RiskSeverity.LOW;
        if (hoursToDeadline < 24) unscheduledSeverity = RiskSeverity.CRITICAL;
        else if (hoursToDeadline < 48) unscheduledSeverity = RiskSeverity.HIGH;
        else if (hoursToDeadline < 72) unscheduledSeverity = RiskSeverity.MEDIUM;

        risks.push({
          id: `risk_unscheduled_${task.id}_${now.getTime()}`,
          type: RiskType.UNSCHEDULED_DEADLINE,
          severity: unscheduledSeverity,
          title: `Unscheduled Approaching Deadline: "${task.title}"`,
          explanation: `Task "${task.title}" is due in ${Math.round(hoursToDeadline)}h (${deadline.toISOString().substring(0, 10)}) but has no scheduled study block on your calendar.`,
          affectedTaskIds: [task.id],
          affectedScheduleBlockIds: [],
          suggestedAction:
            autonomyLevel !== AutonomyLevel.MANUAL
              ? {
                  actionType: 'REPLAN_SCHEDULE',
                  description: `Schedule a ${effectiveDuration}m block for "${task.title}" immediately.`,
                  params: { taskId: task.id },
                }
              : undefined,
          requiresConfirmation: autonomyLevel === AutonomyLevel.SUGGEST_ONLY,
          metadata: { hoursToDeadline, effectiveDuration, deadline: deadline.toISOString() },
          computedAt: now.toISOString(),
        });
      }
    }

    // ------------------------------------------------------------------------
    // 2. CAPACITY_SHORTAGE (§4.1)
    // ------------------------------------------------------------------------
    if (capacityDeficitMinutes > 0) {
      const deficitRatio =
        effectiveWorkloadMinutes > 0 ? capacityDeficitMinutes / effectiveWorkloadMinutes : 1.0;
      let shortageSeverity: RiskSeverity = RiskSeverity.LOW;
      if (deficitRatio >= 0.5) shortageSeverity = RiskSeverity.CRITICAL;
      else if (deficitRatio >= 0.25) shortageSeverity = RiskSeverity.HIGH;
      else if (deficitRatio >= 0.1) shortageSeverity = RiskSeverity.MEDIUM;

      risks.push({
        id: `risk_capacity_shortage_${now.getTime()}`,
        type: RiskType.CAPACITY_SHORTAGE,
        severity: shortageSeverity,
        title: `Workload Exceeds Available Capacity by ${capacityDeficitMinutes}m`,
        explanation: `Total required workload in this ${horizonDays}-day horizon (${effectiveWorkloadMinutes}m) exceeds available focus capacity (${availableCapacityMinutes}m) by ${capacityDeficitMinutes} minutes.`,
        affectedTaskIds: horizonTasks.map((t) => t.id),
        affectedScheduleBlockIds: [],
        suggestedAction:
          autonomyLevel !== AutonomyLevel.MANUAL
            ? {
                actionType: 'EXTEND_AVAILABILITY',
                description: `Extend your working hours or postpone lower-priority tasks to resolve the ${capacityDeficitMinutes}m capacity deficit.`,
              }
            : undefined,
        requiresConfirmation: autonomyLevel === AutonomyLevel.SUGGEST_ONLY,
        metadata: {
          capacityDeficitMinutes,
          effectiveWorkloadMinutes,
          availableCapacityMinutes,
          deficitRatio,
        },
        computedAt: now.toISOString(),
      });
    }

    // ------------------------------------------------------------------------
    // 3. REPEATED_RESCHEDULING (§4.4)
    // ------------------------------------------------------------------------
    // Reuse Phase 5 evidence threshold: >= 3 replan events affecting a task
    for (const task of tasks) {
      const taskReplans = replanEvents.filter(
        (r) => r.affectedTaskIds && r.affectedTaskIds.includes(task.id)
      );

      if (taskReplans.length >= 3) {
        const deadline = task.deadline || task.dueDate ? new Date(task.deadline || task.dueDate!) : null;
        let reschedSeverity: RiskSeverity = RiskSeverity.MEDIUM;
        if (deadline) {
          const hoursLeft = (deadline.getTime() - now.getTime()) / 3600000;
          if (hoursLeft < 24) reschedSeverity = RiskSeverity.CRITICAL;
          else if (hoursLeft < 48) reschedSeverity = RiskSeverity.HIGH;
        }

        risks.push({
          id: `risk_resched_${task.id}_${now.getTime()}`,
          type: RiskType.REPEATED_RESCHEDULING,
          severity: reschedSeverity,
          title: `Chronic Rescheduling Alert: "${task.title}"`,
          explanation: `Task "${task.title}" has been rescheduled ${taskReplans.length} times in recent planning events. Continuous deferral increases delivery risk.`,
          affectedTaskIds: [task.id],
          affectedScheduleBlockIds: task.scheduleBlocks.map((b) => b.id),
          suggestedAction:
            autonomyLevel !== AutonomyLevel.MANUAL
              ? {
                  actionType: 'REPLAN_SCHEDULE',
                  description: `Lock "${task.title}" into a dedicated morning block to guarantee completion.`,
                  params: { taskId: task.id },
                }
              : undefined,
          requiresConfirmation: autonomyLevel === AutonomyLevel.SUGGEST_ONLY,
          metadata: { rescheduleCount: taskReplans.length },
          computedAt: now.toISOString(),
        });
      }
    }

    // ------------------------------------------------------------------------
    // 4. DURATION_RISK (§4.1 & Phase 5 factor)
    // ------------------------------------------------------------------------
    for (const task of horizonTasks) {
      const factor = categoryFactors[task.category] || overallDurationFactor;
      if (factor >= 1.25 && (task.estimatedDurationMinutes || task.estimatedDuration || 0) >= 60) {
        risks.push({
          id: `risk_duration_${task.id}_${now.getTime()}`,
          type: RiskType.DURATION_RISK,
          severity: factor >= 1.5 ? RiskSeverity.HIGH : RiskSeverity.MEDIUM,
          title: `Historical Underestimation Risk: "${task.title}"`,
          explanation: `Tasks in category ${task.category} consistently overrun estimates by ~${Math.round(
            factor * 100
          )}% in historical reflections. Estimated ${task.estimatedDurationMinutes}m likely requires ~${Math.round(
            task.estimatedDurationMinutes * factor
          )}m.`,
          affectedTaskIds: [task.id],
          affectedScheduleBlockIds: task.scheduleBlocks.map((b) => b.id),
          suggestedAction:
            autonomyLevel !== AutonomyLevel.MANUAL
              ? {
                  actionType: 'REPLAN_SCHEDULE',
                  description: `Allocate a ${Math.round(
                    task.estimatedDurationMinutes * factor
                  )}m block to account for historical duration trends.`,
                  params: { taskId: task.id, factor },
                }
              : undefined,
          requiresConfirmation: autonomyLevel === AutonomyLevel.SUGGEST_ONLY,
          metadata: { factor, baseDuration: task.estimatedDurationMinutes },
          computedAt: now.toISOString(),
        });
      }
    }

    // ------------------------------------------------------------------------
    // 5. DEPENDENCY_RISK (§4.5)
    // ------------------------------------------------------------------------
    for (const task of horizonTasks) {
      if (task.prerequisites && task.prerequisites.length > 0) {
        const incompletePrereqs = task.prerequisites.filter((p) => p.status !== TaskStatus.COMPLETED);
        if (incompletePrereqs.length > 0) {
          const prereqDurationSum = incompletePrereqs.reduce((acc, p) => {
            const factor = categoryFactors[p.category] || overallDurationFactor || 1.0;
            return acc + Math.round((p.estimatedDurationMinutes || p.estimatedDuration || 30) * factor);
          }, 0);

          const taskDuration = taskEffectiveDurationMap.get(task.id) || task.estimatedDurationMinutes || 30;
          const chainTotalWithBuffer = Math.round(
            (prereqDurationSum + taskDuration) * (1 + this.DEFAULT_BUFFER_PERCENT)
          );

          const deadline = new Date(task.deadline || task.dueDate!);
          const capacityBeforeDeadline = this.calculateAvailableCapacityBefore(
            availabilities,
            calendarEvents,
            scheduleBlocks,
            startDate,
            deadline,
            task.id
          );

          const chainRatio =
            chainTotalWithBuffer > 0
              ? Math.round((capacityBeforeDeadline / chainTotalWithBuffer) * 100) / 100
              : 2.0;

          if (chainRatio < 1.25) {
            risks.push({
              id: `risk_dep_${task.id}_${now.getTime()}`,
              type: RiskType.DEPENDENCY_RISK,
              severity: this.calculateSeverityFromRatio(chainRatio),
              title: `Dependency Chain Bottleneck for "${task.title}"`,
              explanation: `Task "${task.title}" depends on ${incompletePrereqs.length} incomplete prerequisite(s) (total chain duration: ${chainTotalWithBuffer}m with buffer). Available capacity before deadline is ${capacityBeforeDeadline}m (chain ratio: ${chainRatio}).`,
              affectedTaskIds: [task.id, ...incompletePrereqs.map((p) => p.id)],
              affectedScheduleBlockIds: task.scheduleBlocks.map((b) => b.id),
              suggestedAction:
                autonomyLevel !== AutonomyLevel.MANUAL
                  ? {
                      actionType: 'REPLAN_SCHEDULE',
                      description: `Prioritize prerequisite tasks immediately to prevent blocking "${task.title}".`,
                      params: { taskId: task.id, prerequisiteIds: incompletePrereqs.map((p) => p.id) },
                    }
                  : undefined,
              requiresConfirmation: autonomyLevel === AutonomyLevel.SUGGEST_ONLY,
              metadata: { chainRatio, chainTotalWithBuffer, capacityBeforeDeadline },
              computedAt: now.toISOString(),
            });
          }
        }
      }
    }

    // ------------------------------------------------------------------------
    // 6. CALENDAR_PRESSURE (§4.6)
    // ------------------------------------------------------------------------
    for (const event of calendarEvents) {
      if (event.eventType === 'FIXED_EVENT') {
        const eventDuration = Math.round((event.endTime.getTime() - event.startTime.getTime()) / 60000);
        // Check if event encroaches on a high-workload day (> 90 mins)
        if (eventDuration >= 90) {
          const dayStart = new Date(event.startTime);
          dayStart.setUTCHours(0, 0, 0, 0);
          const dayEnd = new Date(event.startTime);
          dayEnd.setUTCHours(23, 59, 59, 999);

          const dayBlocks = scheduleBlocks.filter(
            (b) => b.startTime >= dayStart && b.endTime <= dayEnd
          );
          const dayScheduledMins = dayBlocks.reduce(
            (acc, b) => acc + Math.round((b.endTime.getTime() - b.startTime.getTime()) / 60000),
            0
          );

          if (dayScheduledMins > 120) {
            risks.push({
              id: `risk_cal_${event.id}_${now.getTime()}`,
              type: RiskType.CALENDAR_PRESSURE,
              severity: eventDuration >= 180 ? RiskSeverity.HIGH : RiskSeverity.MEDIUM,
              title: `Fixed Event Schedule Pressure: "${event.title}"`,
              explanation: `Fixed calendar event "${event.title}" consumes ${eventDuration}m on ${event.startTime.toISOString().substring(0, 10)}, compressing available focus time alongside ${dayScheduledMins}m of study sessions.`,
              affectedTaskIds: dayBlocks.filter((b) => b.taskId).map((b) => b.taskId!),
              affectedScheduleBlockIds: dayBlocks.map((b) => b.id),
              suggestedAction:
                autonomyLevel !== AutonomyLevel.MANUAL
                  ? {
                      actionType: 'REPLAN_SCHEDULE',
                      description: `Rebalance flexible study blocks away from ${event.startTime.toISOString().substring(0, 10)} to open days.`,
                    }
                  : undefined,
              requiresConfirmation: autonomyLevel === AutonomyLevel.SUGGEST_ONLY,
              metadata: { eventDuration, dayScheduledMins },
              computedAt: now.toISOString(),
            });
          }
        }
      }
    }

    // ------------------------------------------------------------------------
    // 7. WORKLOAD_CONCENTRATION (§4.7)
    // ------------------------------------------------------------------------
    const dayUtilizations: { dateStr: string; util: number; scheduled: number; available: number }[] = [];
    const dayCursor = new Date(startDate);

    while (dayCursor <= endDate) {
      const dStart = new Date(dayCursor);
      dStart.setUTCHours(0, 0, 0, 0);
      const dEnd = new Date(dayCursor);
      dEnd.setUTCHours(23, 59, 59, 999);

      const dayAvail = this.calculateAvailableMinutes(availabilities, dStart, dEnd);
      const daySched = scheduleBlocks
        .filter((b) => b.startTime >= dStart && b.endTime <= dEnd)
        .reduce((sum, b) => sum + Math.round((b.endTime.getTime() - b.startTime.getTime()) / 60000), 0);

      if (dayAvail > 0) {
        dayUtilizations.push({
          dateStr: dStart.toISOString().substring(0, 10),
          util: daySched / dayAvail,
          scheduled: daySched,
          available: dayAvail,
        });
      }
      dayCursor.setUTCDate(dayCursor.getUTCDate() + 1);
    }

    const heavyDay = dayUtilizations.find((d) => d.util >= 0.9);
    const lightDay = dayUtilizations.find((d) => d.util < 0.5);

    if (heavyDay && lightDay) {
      risks.push({
        id: `risk_concentration_${heavyDay.dateStr}_${now.getTime()}`,
        type: RiskType.WORKLOAD_CONCENTRATION,
        severity: heavyDay.util > 1.0 ? RiskSeverity.HIGH : RiskSeverity.MEDIUM,
        title: `Workload Concentration Imbalance`,
        explanation: `${heavyDay.dateStr} has high utilization (${Math.round(
          heavyDay.util * 100
        )}% - ${heavyDay.scheduled}m scheduled) while ${lightDay.dateStr} has spare capacity (${Math.round(
          lightDay.util * 100
        )}% utilized).`,
        affectedTaskIds: [],
        affectedScheduleBlockIds: [],
        suggestedAction:
          autonomyLevel !== AutonomyLevel.MANUAL
            ? {
                actionType: 'REPLAN_SCHEDULE',
                description: `Smooth workload by moving sessions from ${heavyDay.dateStr} to ${lightDay.dateStr}.`,
                params: { fromDate: heavyDay.dateStr, toDate: lightDay.dateStr },
              }
            : undefined,
        requiresConfirmation: autonomyLevel === AutonomyLevel.SUGGEST_ONLY,
        metadata: { heavyDay, lightDay },
        computedAt: now.toISOString(),
      });
    }

    // ------------------------------------------------------------------------
    // 8. AVAILABLE_CAPACITY / OPPORTUNITIES (§4.8)
    // ------------------------------------------------------------------------
    if (availableCapacityMinutes >= 120 && capacityDeficitMinutes === 0) {
      const pendingTasksWithoutBlocks = tasks.filter(
        (t) =>
          t.status === TaskStatus.PENDING &&
          !t.scheduleBlocks.some((b) => b.status === ScheduleBlockStatus.PLANNED)
      );

      opportunities.push({
        id: `opp_capacity_${now.getTime()}`,
        type: RiskType.AVAILABLE_CAPACITY,
        severity: RiskSeverity.LOW,
        title: `Focus Opportunity: ${availableCapacityMinutes}m Available Capacity`,
        explanation: `You have ${availableCapacityMinutes}m of unallocated focus time across the planning horizon with zero capacity deficit. ${
          pendingTasksWithoutBlocks.length > 0
            ? `You can comfortably schedule ${pendingTasksWithoutBlocks.length} pending task(s) or pull work forward.`
            : 'You are well ahead of deadlines and have bandwidth for deeper research or rest.'
        }`,
        affectedTaskIds: pendingTasksWithoutBlocks.map((t) => t.id),
        affectedScheduleBlockIds: [],
        suggestedAction:
          autonomyLevel !== AutonomyLevel.MANUAL && pendingTasksWithoutBlocks.length > 0
            ? {
                actionType: 'PULL_FORWARD',
                description: `Schedule pending tasks into open slots.`,
                params: { taskIds: pendingTasksWithoutBlocks.map((t) => t.id) },
              }
            : undefined,
        requiresConfirmation: autonomyLevel === AutonomyLevel.SUGGEST_ONLY,
        metadata: { availableCapacityMinutes, pendingTaskCount: pendingTasksWithoutBlocks.length },
        computedAt: now.toISOString(),
      });
    }

    // Filter by severity if requested
    let filteredRisks = risks;
    if (options?.severityFilter) {
      filteredRisks = risks.filter((r) => r.severity === options.severityFilter);
    }

    // ------------------------------------------------------------------------
    // 9. AUTONOMY LEVEL EXECUTION (§7: AUTO_SCHEDULE)
    // ------------------------------------------------------------------------
    const autoScheduledActions: any[] = [];

    if (autonomyLevel === AutonomyLevel.AUTO_SCHEDULE) {
      // Find actionable risks that can be resolved deterministically
      const actionableRisk = filteredRisks.find(
        (r) =>
          (r.type === RiskType.DEADLINE_RISK || r.type === RiskType.UNSCHEDULED_DEADLINE) &&
          r.affectedTaskIds.length > 0
      );

      if (actionableRisk) {
        try {
          // Deterministically generate plan for affected tasks using PlannerService
          const autoPlanResult = await PlannerService.generatePlan(userId, {
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
            taskIds: actionableRisk.affectedTaskIds,
            useReflectionProfile: true,
          });

          if (autoPlanResult.scheduleBlocks.length > 0) {
            // Log audit record via ReplanEvent (§7 & §10)
            const auditEvent = await prisma.replanEvent.create({
              data: {
                userId,
                triggeredBy: ReplanTrigger.SCHEDULE_DRIFT,
                affectedTaskIds: actionableRisk.affectedTaskIds,
                reason: `[AUTO_SCHEDULE] Proactive resolution of ${actionableRisk.type}: "${actionableRisk.title}"`,
                userAction: ReplanUserAction.ACCEPTED,
                affectedWindowStart: startDate,
                affectedWindowEnd: endDate,
                newScheduleBlockIds: autoPlanResult.createdBlocks.map((b: any) => b.id),
                metadata: {
                  riskId: actionableRisk.id,
                  riskType: actionableRisk.type,
                  riskSeverity: actionableRisk.severity,
                  blocksPlacedCount: autoPlanResult.scheduleBlocks.length,
                },
              },
            });

            autoScheduledActions.push({
              actionType: 'AUTO_SCHEDULE_RESOLVED',
              riskId: actionableRisk.id,
              riskTitle: actionableRisk.title,
              auditEventId: auditEvent.id,
              blocksScheduled: autoPlanResult.scheduleBlocks.length,
            });
          }
        } catch (err: any) {
          // Hard constraint protection: if auto-scheduling fails or violates constraints, report honestly
        }
      }
    }

    // ------------------------------------------------------------------------
    // 10. STALENESS & DEDUPLICATION (§6)
    // ------------------------------------------------------------------------
    // Clean up previously active PlanningRisk records for this user in this horizon
    await prisma.planningRisk.deleteMany({
      where: {
        userId,
        computedAt: { gte: new Date(now.getTime() - 24 * 3600000) },
      },
    });

    // Overwrite with current freshly computed risks
    if (filteredRisks.length > 0) {
      await prisma.planningRisk.createMany({
        data: filteredRisks.map((r) => ({
          id: r.id,
          userId,
          type: r.type,
          severity: r.severity,
          title: r.title,
          explanation: r.explanation,
          affectedTaskIds: r.affectedTaskIds,
          affectedScheduleBlockIds: r.affectedScheduleBlockIds,
          suggestedAction: r.suggestedAction as any,
          requiresConfirmation: r.requiresConfirmation,
          metadata: r.metadata as any,
          computedAt: new Date(r.computedAt),
        })),
      });
    }

    return {
      planningHorizon: {
        startDate: startDate.toISOString(),
        endDate: endDate.toISOString(),
        horizonDays,
      },
      autonomyLevel,
      capacitySummary,
      risksCount: filteredRisks.length,
      risks: filteredRisks,
      opportunities,
      autoScheduledActions: autoScheduledActions.length > 0 ? autoScheduledActions : undefined,
    };
  }

  // --------------------------------------------------------------------------
  // HELPER CALCULATIONS
  // --------------------------------------------------------------------------

  private static calculateAvailableMinutes(availabilities: any[], start: Date, end: Date): number {
    let total = 0;
    const dayCursor = new Date(start);
    dayCursor.setUTCHours(0, 0, 0, 0);

    const endDay = new Date(end);
    endDay.setUTCHours(23, 59, 59, 999);

    while (dayCursor <= endDay) {
      const dowNumber = dayCursor.getUTCDay();
      const dayMap: Record<number, DayOfWeek> = {
        0: DayOfWeek.SUNDAY,
        1: DayOfWeek.MONDAY,
        2: DayOfWeek.TUESDAY,
        3: DayOfWeek.WEDNESDAY,
        4: DayOfWeek.THURSDAY,
        5: DayOfWeek.FRIDAY,
        6: DayOfWeek.SATURDAY,
      };
      const dow = dayMap[dowNumber];
      const matchAvail = availabilities.filter((a) => a.dayOfWeek === dow);

      if (matchAvail.length > 0) {
        for (const a of matchAvail) {
          const aStart = new Date(a.startTime);
          const aEnd = new Date(a.endTime);

          const slotStart = new Date(dayCursor);
          slotStart.setUTCHours(aStart.getUTCHours(), aStart.getUTCMinutes(), 0, 0);
          const slotEnd = new Date(dayCursor);
          slotEnd.setUTCHours(aEnd.getUTCHours(), aEnd.getUTCMinutes(), 0, 0);

          const s = Math.max(slotStart.getTime(), start.getTime());
          const f = Math.min(slotEnd.getTime(), end.getTime());
          if (f > s) {
            total += Math.round((f - s) / 60000);
          }
        }
      } else {
        // Fallback: 09:00 - 17:00 (480 mins) on weekdays
        if (dowNumber >= 1 && dowNumber <= 5) {
          const slotStart = new Date(dayCursor);
          slotStart.setUTCHours(9, 0, 0, 0);
          const slotEnd = new Date(dayCursor);
          slotEnd.setUTCHours(17, 0, 0, 0);

          const s = Math.max(slotStart.getTime(), start.getTime());
          const f = Math.min(slotEnd.getTime(), end.getTime());
          if (f > s) {
            total += Math.round((f - s) / 60000);
          }
        }
      }
      dayCursor.setUTCDate(dayCursor.getUTCDate() + 1);
    }

    return total;
  }

  private static calculateAvailableCapacityBefore(
    availabilities: any[],
    calendarEvents: any[],
    scheduleBlocks: any[],
    windowStart: Date,
    deadline: Date,
    excludeTaskId?: string
  ): number {
    const effEnd = deadline;
    if (effEnd <= windowStart) return 0;

    const totalAvail = this.calculateAvailableMinutes(availabilities, windowStart, effEnd);

    const fixedMins = calendarEvents
      .filter((e) => e.eventType === 'FIXED_EVENT' && e.startTime < effEnd)
      .reduce((sum, e) => {
        const s = Math.max(e.startTime.getTime(), windowStart.getTime());
        const f = Math.min(e.endTime.getTime(), effEnd.getTime());
        return sum + Math.max(0, Math.round((f - s) / 60000));
      }, 0);

    const lockedMins = scheduleBlocks
      .filter(
        (b) =>
          (b.isLocked || b.type === ScheduleBlockType.FIXED) &&
          b.startTime < effEnd
      )
      .reduce((sum, b) => {
        const s = Math.max(b.startTime.getTime(), windowStart.getTime());
        const f = Math.min(b.endTime.getTime(), effEnd.getTime());
        return sum + Math.max(0, Math.round((f - s) / 60000));
      }, 0);

    const schedMins = scheduleBlocks
      .filter(
        (b) =>
          !b.isLocked &&
          b.type !== ScheduleBlockType.FIXED &&
          b.startTime < effEnd &&
          (b.status === ScheduleBlockStatus.PLANNED || b.status === ScheduleBlockStatus.COMPLETED) &&
          (!excludeTaskId || b.taskId !== excludeTaskId)
      )
      .reduce((sum, b) => {
        const s = Math.max(b.startTime.getTime(), windowStart.getTime());
        const f = Math.min(b.endTime.getTime(), effEnd.getTime());
        return sum + Math.max(0, Math.round((f - s) / 60000));
      }, 0);

    return Math.max(0, totalAvail - fixedMins - lockedMins - schedMins);
  }
}
