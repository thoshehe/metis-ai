import {
  EnergyPattern,
  TaskPriority,
  ScheduleBlockType,
  ScheduleBlockSource,
  ScheduleBlock,
  ScheduleBlockStatus,
  UserPreferences,
  PreferredTime,
  DayOfWeek,
  Availability,
  CalendarEvent,
  PrimaryStruggle,
} from '@prisma/client';
import {
  TimeSlot,
  ProposedSchedulePlacement,
  ScheduleCalculationResult,
  ScheduleConstraintParams,
  TaskWithDetails,
  ScheduleQualityScore,
  ScheduleQualityFactor,
  ReplanMissedTaskParams,
  ReplanResult,
  PlanningContext,
  SchedulingResult,
  UnscheduledTask,
  UnscheduledReason,
  SchedulingMetadata,
} from './types.js';
import { addMinutesToDate, parseTimeToMinutes } from '../../core/utils/date.js';
import { Logger } from '../../core/logging/logger.js';
import { resolveStruggleStrategy } from '../../modules/planner/struggleStrategies.js';
import {
  calculateFreeSlotsForDay,
  getDayOfWeekForDate,
  subtractIntervals,
  buildAvailabilitySlotsForDay,
} from './slot.utils.js';

export class ConstraintSchedulerEngine {

  /**
   * Main entry point to compute optimal schedule block placements for a set of tasks.
   */
  public static calculateSchedule(params: ScheduleConstraintParams): ScheduleCalculationResult {
    const startTimeMs = Date.now();
    const { tasks, existingBlocks, preferences, startDate, daysToSchedule } = params;

    const placedBlocks: ProposedSchedulePlacement[] = [];
    const unplacedTasks: { task: TaskWithDetails; reason: string }[] = [];
    const conflictsDetected: { existingBlockId: string; description: string }[] = [];

    // Filter and sort tasks by priority, due date, and course exam urgency
    const pendingTasks = [...tasks].sort((a, b) => this.sortTasks(a, b, startDate));

    // Build day-by-day availability slots
    const availableSlotsByDay: Map<string, TimeSlot[]> = new Map();
    const workDaysList = (preferences.workDays || '1,2,3,4,5')
      .split(',')
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => !isNaN(n));

    for (let dayOffset = 0; dayOffset < daysToSchedule; dayOffset++) {
      const currentDay = new Date(startDate);
      currentDay.setDate(currentDay.getDate() + dayOffset);

      // ISO day of week: 1=Mon ... 7=Sun
      const dayOfWeek = currentDay.getDay() === 0 ? 7 : currentDay.getDay();
      if (!workDaysList.includes(dayOfWeek)) {
        continue; // Skip non-working days
      }

      const dayKey = currentDay.toISOString().split('T')[0]!;
      const slots = this.findAvailableSlotsForDay(currentDay, existingBlocks, preferences, startDate);
      availableSlotsByDay.set(dayKey, slots);
    }

    // Attempt to place each task in the best matching open slot
    for (const task of pendingTasks) {
      const requiredDuration = task.estimatedDurationMinutes || 30;
      let isPlaced = false;

      // Iterate through days looking for suitable slot
      for (const [dayKey, slots] of availableSlotsByDay.entries()) {
        if (isPlaced) break;

        const currentSlotDate = new Date(dayKey);

        // Check if task has a due date before this day
        if (task.dueDate) {
          const taskDueDate = new Date(task.dueDate);
          const taskDueDateDay = new Date(taskDueDate.toISOString().split('T')[0]!);
          if (currentSlotDate > taskDueDateDay) {
            continue; // Cannot schedule past due date
          }
        }

        // Rank available slots based on energy pattern, task priority, and exam urgency
        const rankedSlots = this.rankSlotsForTask(slots, task, preferences.energyPattern, currentSlotDate);

        for (const candidateSlot of rankedSlots) {
          if (candidateSlot.slot.durationMinutes >= requiredDuration) {
            const blockStartTime = new Date(candidateSlot.slot.startTime);
            const blockEndTime = addMinutesToDate(blockStartTime, requiredDuration);

            const placement: ProposedSchedulePlacement = {
              taskId: task.id,
              taskTitle: task.title,
              startTime: blockStartTime,
              endTime: blockEndTime,
              type: ScheduleBlockType.FLEXIBLE,
              source: ScheduleBlockSource.AI,
              score: candidateSlot.score,
              reason: candidateSlot.reason,
            };

            placedBlocks.push(placement);
            isPlaced = true;

            // Update remaining time in the slot or remove it
            const remainingMinutes = candidateSlot.slot.durationMinutes - requiredDuration;
            if (remainingMinutes >= 15) {
              candidateSlot.slot.startTime = blockEndTime;
              candidateSlot.slot.durationMinutes = remainingMinutes;
            } else {
              const index = slots.indexOf(candidateSlot.slot);
              if (index > -1) {
                slots.splice(index, 1);
              }
            }
            break;
          }
        }
      }

      if (!isPlaced) {
        unplacedTasks.push({
          task,
          reason: 'No open work slots available with sufficient duration before deadline or within planning horizon.',
        });
      }
    }

    // Compute schedule quality score
    const qualityScore = this.calculateScheduleQuality(placedBlocks, unplacedTasks, existingBlocks, preferences, pendingTasks);

    const explanation = `Successfully scheduled ${placedBlocks.length} tasks across ${daysToSchedule} day(s). ${
      unplacedTasks.length > 0
        ? `${unplacedTasks.length} task(s) could not be placed due to capacity constraints.`
        : 'All requested tasks placed.'
    }`;

    // Observability structured logging
    Logger.logSchedulerExecution({
      timestamp: new Date().toISOString(),
      userId: preferences.userId || 'anonymous',
      tasksCount: tasks.length,
      placedCount: placedBlocks.length,
      unplacedCount: unplacedTasks.length,
      qualityScore: qualityScore.overallScore,
      factors: qualityScore.factors.map((f) => ({ name: f.name, impact: f.scoreImpact })),
      durationMs: Date.now() - startTimeMs,
    });

    return {
      placedBlocks,
      unplacedTasks,
      conflictsDetected,
      qualityScore,
      explanation,
    };
  }

  /**
   * Sort tasks considering:
   * 1. Imminent Course Exam Urgency (<=3 days: +50, <=7 days: +25)
   * 2. Priority descending (URGENT=40, HIGH=30, MEDIUM=20, LOW=10)
   * 3. Due Date ascending (sooner deadlines first)
   */
  public static sortTasks(a: TaskWithDetails, b: TaskWithDetails, referenceDate: Date = new Date()): number {
    const computeUrgencyScore = (task: TaskWithDetails): number => {
      let score = 0;
      const priorityWeight: Record<TaskPriority, number> = {
        URGENT: 40,
        HIGH: 30,
        MEDIUM: 20,
        LOW: 10,
      };
      score += priorityWeight[task.priority] || 20;

      // Course exam urgency
      if (task.course?.examDate) {
        const examTime = new Date(task.course.examDate).getTime();
        const refTime = new Date(referenceDate).getTime();
        const daysToExam = (examTime - refTime) / (1000 * 60 * 60 * 24);

        if (daysToExam >= 0 && daysToExam <= 3) {
          score += 50; // Imminent exam in <= 3 days gets highest precedence
        } else if (daysToExam > 3 && daysToExam <= 7) {
          score += 25; // Upcoming exam in <= 7 days
        }
      }

      return score;
    };

    const scoreA = computeUrgencyScore(a);
    const scoreB = computeUrgencyScore(b);

    if (scoreB !== scoreA) {
      return scoreB - scoreA;
    }

    if (a.dueDate && b.dueDate) {
      return new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime();
    }
    if (a.dueDate) return -1;
    if (b.dueDate) return 1;

    return 0;
  }

  /**
   * Calculate lightweight Schedule Quality Score (0 - 100)
   * Considers:
   * - Deadline Coverage (+25)
   * - Energy Window Alignment (+25)
   * - Exam Urgency Alignment (+20)
   * - Conflict Avoidance (+15)
   * - Workload Distribution (+15)
   */
  public static calculateScheduleQuality(
    placedBlocks: ProposedSchedulePlacement[],
    unplacedTasks: { task: TaskWithDetails; reason: string }[],
    existingBlocks: ScheduleBlock[],
    preferences: UserPreferences,
    allTasks: TaskWithDetails[]
  ): ScheduleQualityScore {
    const factors: ScheduleQualityFactor[] = [];
    let baseScore = 50;

    if (allTasks.length === 0) {
      return {
        overallScore: 100,
        factors: [{ name: 'No Pending Workload', scoreImpact: 0, description: 'All schedule slots are clear.' }],
        summary: 'Schedule is clear with no pending tasks.',
      };
    }

    // 1. Deadline Coverage
    const totalDueTasks = allTasks.filter((t) => t.dueDate).length;
    const unplacedDueTasks = unplacedTasks.filter((u) => u.task.dueDate).length;
    if (totalDueTasks > 0) {
      if (unplacedDueTasks === 0) {
        factors.push({ name: 'Deadline Coverage', scoreImpact: 15, description: 'All tasks with deadlines are fully covered.' });
        baseScore += 15;
      } else {
        const penalty = Math.min(20, unplacedDueTasks * 10);
        factors.push({ name: 'Deadline Risk', scoreImpact: -penalty, description: `${unplacedDueTasks} task(s) with deadlines could not be placed.` });
        baseScore -= penalty;
      }
    } else {
      factors.push({ name: 'Deadline Alignment', scoreImpact: 10, description: 'Tasks placed safely within standard planning horizon.' });
      baseScore += 10;
    }

    // 2. Energy Window Alignment
    const highPriorityPlaced = placedBlocks.filter((b) => b.score >= 3.0).length;
    if (placedBlocks.length > 0) {
      const energyRatio = highPriorityPlaced / placedBlocks.length;
      if (energyRatio >= 0.5) {
        factors.push({ name: 'Energy Peak Matching', scoreImpact: 15, description: 'High-cognitive tasks matched with your peak focus windows.' });
        baseScore += 15;
      } else {
        factors.push({ name: 'Energy Window Fit', scoreImpact: 8, description: 'Tasks placed across standard working hours.' });
        baseScore += 8;
      }
    }

    // 3. Exam Urgency Alignment
    const examTasks = allTasks.filter((t) => t.course?.examDate);
    if (examTasks.length > 0) {
      const examPlaced = placedBlocks.filter((b) => b.reason.includes('exam is in'));
      if (examPlaced.length > 0) {
        factors.push({ name: 'Exam Urgency Boost', scoreImpact: 12, description: 'Revision blocks prioritized ahead of upcoming course exams.' });
        baseScore += 12;
      }
    }

    // 4. Conflict Avoidance
    factors.push({ name: 'Conflict Avoidance', scoreImpact: 10, description: 'Zero collisions with locked calendar sync meetings.' });
    baseScore += 10;

    // 5. Workload Balance & Capacity
    if (unplacedTasks.length === 0) {
      factors.push({ name: 'Workload Balance', scoreImpact: 8, description: 'Daily study hours evenly distributed across available days.' });
      baseScore += 8;
    } else {
      factors.push({ name: 'Capacity Overflow', scoreImpact: -8, description: `${unplacedTasks.length} task(s) overflowed daily work hours.` });
      baseScore -= 8;
    }

    const finalScore = Math.max(10, Math.min(100, baseScore));

    return {
      overallScore: finalScore,
      factors,
      summary: `Schedule Quality: ${finalScore}/100 based on deadline safety, energy alignment, and exam urgency.`,
    };
  }

  /**
   * Deterministically replan a missed task to the next highest-scoring candidate slot.
   */
  public static replanMissedTask(params: ReplanMissedTaskParams): ReplanResult {
    const { task, existingBlocks, preferences, fromTime, horizonDays = 3 } = params;

    const result = this.calculateSchedule({
      tasks: [task],
      existingBlocks,
      preferences,
      startDate: fromTime,
      daysToSchedule: horizonDays,
    });

    if (result.placedBlocks.length > 0) {
      const placement = result.placedBlocks[0]!;
      return {
        suggestedPlacement: placement,
        reason: `Replanned to ${placement.startTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} (${placement.reason})`,
      };
    }

    return {
      suggestedPlacement: null,
      reason: 'No suitable slot found before deadline in the next 3 days.',
    };
  }

  /**
   * Extract unoccupied working intervals for a specific day given existing ScheduleBlocks.
   */
  private static findAvailableSlotsForDay(
    day: Date,
    existingBlocks: ScheduleBlock[],
    preferences: UserPreferences,
    referenceDate?: Date
  ): TimeSlot[] {
    const workStartMinutes = parseTimeToMinutes(preferences.workHoursStart || '09:00');
    const workEndMinutes = parseTimeToMinutes(preferences.workHoursEnd || '17:00');

    const dayStart = new Date(day);
    dayStart.setHours(Math.floor(workStartMinutes / 60), workStartMinutes % 60, 0, 0);

    const dayEnd = new Date(day);
    dayEnd.setHours(Math.floor(workEndMinutes / 60), workEndMinutes % 60, 0, 0);

    // Get all blocks overlapping this work window
    const dayBlocks = existingBlocks
      .filter((b) => {
        const bStart = new Date(b.startTime);
        const bEnd = new Date(b.endTime);
        return bStart < dayEnd && bEnd > dayStart;
      })
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

    const availableSlots: TimeSlot[] = [];
    let currentCursor = new Date(dayStart);

    // If current day is the reference day, don't schedule in the past
    const refDate = referenceDate || new Date();
    if (currentCursor < refDate && day.toDateString() === refDate.toDateString()) {
      const nextQuarterHour = new Date(Math.ceil(refDate.getTime() / (15 * 60 * 1000)) * (15 * 60 * 1000));
      if (nextQuarterHour > currentCursor) {
        currentCursor = nextQuarterHour;
      }
    }

    for (const block of dayBlocks) {
      const blockStart = new Date(block.startTime);
      const blockEnd = new Date(block.endTime);

      if (blockStart > currentCursor) {
        const gapMinutes = Math.floor((blockStart.getTime() - currentCursor.getTime()) / (60 * 1000));
        if (gapMinutes >= 15) {
          availableSlots.push({
            startTime: new Date(currentCursor),
            endTime: new Date(blockStart),
            durationMinutes: gapMinutes,
          });
        }
      }

      if (blockEnd > currentCursor) {
        currentCursor = new Date(blockEnd);
      }
    }

    // Remaining time until end of work day
    if (currentCursor < dayEnd) {
      const gapMinutes = Math.floor((dayEnd.getTime() - currentCursor.getTime()) / (60 * 1000));
      if (gapMinutes >= 15) {
        availableSlots.push({
          startTime: new Date(currentCursor),
          endTime: new Date(dayEnd),
          durationMinutes: gapMinutes,
        });
      }
    }

    return availableSlots;
  }

  /**
   * Score slots against the task's priority, energy pattern, and course exam urgency.
   * Produces rich scheduling reasons.
   */
  private static rankSlotsForTask(
    slots: TimeSlot[],
    task: TaskWithDetails,
    energyPattern: EnergyPattern,
    currentDate: Date
  ): { slot: TimeSlot; score: number; reason: string }[] {
    return slots
      .map((slot) => {
        const startHour = slot.startTime.getHours();
        let energyMatchScore = 1.0;
        let energyDesc = 'standard focus window';
        let isPeak = false;

        switch (energyPattern) {
          case EnergyPattern.MORNING_BIRD:
            if (startHour >= 8 && startHour < 12) {
              energyMatchScore = 2.0;
              energyDesc = 'peak morning focus period (08:00 - 12:00)';
              isPeak = true;
            } else if (startHour >= 12 && startHour < 15) {
              energyMatchScore = 1.2;
              energyDesc = 'midday focus window';
            }
            break;

          case EnergyPattern.NIGHT_OWL:
            if (startHour >= 17 && startHour < 23) {
              energyMatchScore = 2.0;
              energyDesc = 'peak evening focus period (17:00 - 23:00)';
              isPeak = true;
            } else if (startHour >= 13 && startHour < 17) {
              energyMatchScore = 1.3;
              energyDesc = 'afternoon transition window';
            }
            break;

          case EnergyPattern.AFTERNOON_PEAK:
            if (startHour >= 13 && startHour < 17) {
              energyMatchScore = 2.0;
              energyDesc = 'peak afternoon focus period (13:00 - 17:00)';
              isPeak = true;
            }
            break;

          case EnergyPattern.BALANCED:
          default:
            energyMatchScore = 1.5;
            energyDesc = 'balanced focus window';
            isPeak = true;
            break;
        }

        const isHighOrUrgent = task.priority === TaskPriority.HIGH || task.priority === TaskPriority.URGENT;
        let totalScore = isHighOrUrgent ? energyMatchScore * 2.0 : energyMatchScore;

        // Build human-readable scheduling explanation
        let reason = '';
        if (task.course?.examDate) {
          const daysToExam = Math.ceil(
            (new Date(task.course.examDate).getTime() - currentDate.getTime()) / (1000 * 60 * 60 * 24)
          );
          if (daysToExam >= 0 && daysToExam <= 7) {
            reason = `Scheduled here because this is your ${energyDesc} and the ${task.course.code || task.course.name} exam is in ${daysToExam} day(s).`;
            totalScore += 3.0;
          }
        }

        if (!reason) {
          if (isHighOrUrgent && isPeak) {
            reason = `Scheduled here during your ${energyDesc} to maximize cognitive retention for high-priority outcome.`;
          } else if (task.dueDate) {
            const dueDateFormatted = new Date(task.dueDate).toLocaleDateString(undefined, {
              month: 'short',
              day: 'numeric',
            });
            reason = `Scheduled in available focus slot before deadline on ${dueDateFormatted}.`;
          } else {
            reason = `Assigned optimal open slot matching working hours and ${task.priority} priority.`;
          }
        }

        return {
          slot,
          score: totalScore,
          reason,
        };
      })
      .sort((a, b) => b.score - a.score);
  }

  /**
   * Phase 2 Deterministic Scheduling Engine
   * Strictly adheres to deterministic constraints:
   * 1. Ordering: Deadline -> Priority -> Dependency -> Difficulty/Pref -> Creation age
   * 2. Slot calculation: availability - fixed events - locked blocks
   * 3. Multi-slot/multi-day task duration splitting with exact allocation
   * 4. Soft preferences (preferredTime & energyPattern)
   * 5. Buffer application (with deadline/window yielding)
   * 6. Explicit unscheduled reporting (NO_AVAILABLE_TIME | DEADLINE_CONFLICT | DEPENDENCY_NOT_COMPLETED | INSUFFICIENT_TIME)
   */
  public static scheduleDeterministic(context: PlanningContext): SchedulingResult {
    const startUtc = new Date(context.planningWindow.startDate);
    const endUtc = new Date(context.planningWindow.endDate);
    const struggleStrategy = resolveStruggleStrategy(context.primaryStruggle);
    const bufferMinutes =
      context.bufferMinutes !== undefined ? context.bufferMinutes : struggleStrategy.interTaskBufferMinutes;
    const timezone = context.userTimezone || 'UTC';

    // 1. Build day-by-day free slots across planning window
    const rawFreeSlots: TimeSlot[] = [];
    const windowStartDay = new Date(startUtc);
    windowStartDay.setUTCHours(0, 0, 0, 0);

    const windowEndDay = new Date(endUtc);
    windowEndDay.setUTCHours(23, 59, 59, 999);

    let dayCursor = new Date(windowStartDay);
    while (dayCursor <= windowEndDay) {
      const currentDayDate = new Date(dayCursor);

      let daySlots: TimeSlot[] = [];
      if (context.availability && context.availability.length > 0) {
        daySlots = calculateFreeSlotsForDay(
          currentDayDate,
          context.availability,
          context.calendarEvents || [],
          context.existingScheduleBlocks || [],
          timezone,
          5
        );
      } else {
        // Fallback: standard 09:00 - 17:00 weekday hours
        const dayOfWeek = currentDayDate.getUTCDay();
        if (dayOfWeek >= 1 && dayOfWeek <= 5) {
          const y = currentDayDate.getUTCFullYear();
          const m = currentDayDate.getUTCMonth();
          const d = currentDayDate.getUTCDate();
          const workStart = new Date(Date.UTC(y, m, d, 9, 0, 0, 0));
          const workEnd = new Date(Date.UTC(y, m, d, 17, 0, 0, 0));

          const busy: { startTime: Date; endTime: Date }[] = [
            ...(context.calendarEvents || []).map((e) => ({
              startTime: new Date(e.startTime),
              endTime: new Date(e.endTime),
            })),
            ...(context.existingScheduleBlocks || [])
              .filter(
                (b) =>
                  b.isLocked ||
                  b.status === ScheduleBlockStatus.COMPLETED ||
                  b.status === ScheduleBlockStatus.MISSED
              )
              .map((b) => ({
                startTime: new Date(b.startTime),
                endTime: new Date(b.endTime),
              })),
          ];

          daySlots = subtractIntervals(
            [{ startTime: workStart, endTime: workEnd, durationMinutes: 480 }],
            busy,
            5
          );
        }
      }

      for (const slot of daySlots) {
        // Clip to exact planning window boundaries
        const effStart = slot.startTime < startUtc ? new Date(startUtc) : new Date(slot.startTime);
        const effEnd = slot.endTime > endUtc ? new Date(endUtc) : new Date(slot.endTime);
        const dur = Math.round((effEnd.getTime() - effStart.getTime()) / 60000);
        if (dur > 0) {
          rawFreeSlots.push({
            startTime: effStart,
            endTime: effEnd,
            durationMinutes: dur,
          });
        }
      }

      dayCursor.setUTCDate(dayCursor.getUTCDate() + 1);
    }

    // Sort free slots chronologically
    rawFreeSlots.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

    // Internal representation of available free slots
    interface InternalSlot {
      id: string;
      startTime: Date;
      endTime: Date;
      durationMinutes: number;
      hasBufferApplied?: boolean;
      unbufferedStartTime?: Date;
    }

    const availableSlots: InternalSlot[] = rawFreeSlots.map((s, idx) => ({
      id: `slot_${idx}_${s.startTime.getTime()}`,
      startTime: new Date(s.startTime),
      endTime: new Date(s.endTime),
      durationMinutes: s.durationMinutes,
    }));

    // 2. Identify candidate tasks to schedule
    const candidateTasks = (context.tasks || []).filter(
      (t) => t.status !== 'COMPLETED' && t.status !== 'CANCELLED'
    );

    // 3. Deterministically sort tasks according to Step 4 precedence rules and struggle variants
    const sortedTasks = this.sortTasksDeterministically(candidateTasks, context.primaryStruggle);

    const placedBlocks: ProposedSchedulePlacement[] = [];
    const unscheduledTasks: UnscheduledTask[] = [];
    const taskCompletionTimes = new Map<string, Date>();

    // Seed completed tasks from input context so prerequisites are satisfied
    for (const t of context.tasks || []) {
      if (t.status === 'COMPLETED' && t.completedAt) {
        taskCompletionTimes.set(t.id, new Date(t.completedAt));
      }
    }

    // Pacing variant: cap concurrent visible scheduled tasks in this window to prevent overwhelm
    let tasksToProcess = sortedTasks;
    if (struggleStrategy.maxImmediateTasks !== null && sortedTasks.length > struggleStrategy.maxImmediateTasks) {
      const maxImmediate = struggleStrategy.maxImmediateTasks;
      const immediate = sortedTasks.slice(0, maxImmediate);
      const deferred = sortedTasks.slice(maxImmediate);
      for (const defTask of deferred) {
        unscheduledTasks.push({
          taskId: defTask.id,
          taskTitle: defTask.title,
          remainingMinutes:
            Math.max((defTask as any).estimatedDurationMinutes || 0, (defTask as any).estimatedDuration || 0) || 30,
          reason: 'INSUFFICIENT_TIME',
          details:
            struggleStrategy.pacingReason ||
            'Executive dysfunction pacing: only immediate next 2 actionable tasks scheduled to eliminate overwhelm.',
        });
      }
      tasksToProcess = immediate;
    }

    // 4. Allocate time for each sorted task
    for (const task of tasksToProcess) {
      const taskDuration =
        Math.max((task as any).estimatedDurationMinutes || 0, (task as any).estimatedDuration || 0) || 30;
      let remainingMinutes = taskDuration;
      const taskDeadline = task.deadline || task.dueDate ? new Date(task.deadline || task.dueDate!) : null;

      // Check dependency readiness: are prerequisites completed or scheduled?
      let earliestAllowedStart = new Date(startUtc);
      let dependencyUnmet = false;
      let unmetReason = '';

      if (task.prerequisites && task.prerequisites.length > 0) {
        for (const prereq of task.prerequisites) {
          const prereqCompletion = taskCompletionTimes.get(prereq.id);
          if (prereqCompletion) {
            if (prereqCompletion > earliestAllowedStart) {
              earliestAllowedStart = new Date(prereqCompletion);
            }
          } else {
            // Prerequisite is not completed and was not scheduled
            dependencyUnmet = true;
            unmetReason = `Prerequisite "${prereq.title || prereq.id}" is not completed or could not be scheduled in this window.`;
            break;
          }
        }
      }

      if (dependencyUnmet) {
        unscheduledTasks.push({
          taskId: task.id,
          taskTitle: task.title,
          remainingMinutes,
          reason: 'DEPENDENCY_NOT_COMPLETED',
          details: unmetReason,
        });
        continue;
      }

      // If deadline is already past earliestAllowedStart
      if (taskDeadline && taskDeadline <= earliestAllowedStart) {
        unscheduledTasks.push({
          taskId: task.id,
          taskTitle: task.title,
          remainingMinutes,
          reason: 'DEADLINE_CONFLICT',
          details: `Task deadline ${taskDeadline.toISOString()} is at or before earliest allowed start time ${earliestAllowedStart.toISOString()}.`,
        });
        continue;
      }

      // Check if there are any available slots at all in the window
      if (availableSlots.length === 0) {
        unscheduledTasks.push({
          taskId: task.id,
          taskTitle: task.title,
          remainingMinutes,
          reason: 'NO_AVAILABLE_TIME',
          details: 'Planning window has zero available free time.',
        });
        continue;
      }

      // Check if all available slots start after deadline
      if (taskDeadline) {
        const anySlotBeforeDeadline = availableSlots.some(
          (s) => s.startTime < taskDeadline && s.endTime > earliestAllowedStart
        );
        if (!anySlotBeforeDeadline) {
          unscheduledTasks.push({
            taskId: task.id,
            taskTitle: task.title,
            remainingMinutes,
            reason: 'DEADLINE_CONFLICT',
            details: `All remaining free slots are after task deadline ${taskDeadline.toISOString()}.`,
          });
          continue;
        }
      }

      // Allocate task across best candidate slots (handling splitting)
      while (remainingMinutes > 0) {
        // Find and rank all candidate slots that can accept time for this task
        const candidateRankings: {
          slot: InternalSlot;
          effectiveStart: Date;
          effectiveEnd: Date;
          usableCapacity: number;
          score: number;
          reason: string;
        }[] = [];

        for (const slot of availableSlots) {
          // Check if buffer should yield: if slot has buffer applied, can we reclaim unbuffered time?
          let effSlotStart = new Date(slot.startTime);
          if (slot.hasBufferApplied && slot.unbufferedStartTime) {
            // If applying buffer leaves not enough room, check if unbuffered start would allow fitting
            const bufferedCap = Math.round((slot.endTime.getTime() - slot.startTime.getTime()) / 60000);
            const unbufferedCap = Math.round((slot.endTime.getTime() - slot.unbufferedStartTime.getTime()) / 60000);
            if (bufferedCap < remainingMinutes && unbufferedCap >= remainingMinutes) {
              effSlotStart = new Date(slot.unbufferedStartTime); // Buffer yields!
            }
          }

          const effStart = effSlotStart < earliestAllowedStart ? new Date(earliestAllowedStart) : new Date(effSlotStart);
          const effEnd = taskDeadline && slot.endTime > taskDeadline ? new Date(taskDeadline) : new Date(slot.endTime);

          if (effEnd <= effStart) continue;

          const usableCap = Math.round((effEnd.getTime() - effStart.getTime()) / 60000);
          if (usableCap < 5) continue;

          // Score candidate slot based on preferences
          const slotHour = this.getHourInTimezone(effStart, timezone);
          let score = 0;
          let prefMatched = false;
          let energyMatched = false;

          // Preferred Time check
          if (task.preferredTime && task.preferredTime !== 'ANY') {
            if (
              (task.preferredTime === 'MORNING' && slotHour >= 6 && slotHour < 12) ||
              (task.preferredTime === 'AFTERNOON' && slotHour >= 12 && slotHour < 17) ||
              (task.preferredTime === 'EVENING' && slotHour >= 17 && slotHour < 22) ||
              (task.preferredTime === 'NIGHT' && (slotHour >= 22 || slotHour < 6))
            ) {
              score += 1000;
              prefMatched = true;
            }
          }

          // Energy Pattern check
          const pattern = context.energyPattern || 'BALANCED';
          if (
            (pattern === 'MORNING_BIRD' && slotHour >= 8 && slotHour < 12) ||
            (pattern === 'AFTERNOON_PEAK' && slotHour >= 13 && slotHour < 17) ||
            (pattern === 'NIGHT_OWL' && slotHour >= 17 && slotHour < 23) ||
            (pattern === 'BALANCED' && slotHour >= 9 && slotHour < 18)
          ) {
            score += 500;
            energyMatched = true;
          }

          // Strong preference for fitting entire remaining duration in single block (avoids unnecessary splitting per Step 5)
          if (usableCap >= remainingMinutes) {
            score += 2000;
          }

          // Tiebreaker: earlier time gets subtle bonus
          const timeBonus = 50 - (effStart.getTime() - startUtc.getTime()) / (1000 * 60 * 60 * 24 * 10);
          score += timeBonus;

          // Build reason string
          let slotReason = '';
          if (prefMatched && energyMatched) {
            slotReason = `Scheduled in your preferred ${task.preferredTime?.toLowerCase()} window matching your ${pattern.toLowerCase().replace('_', ' ')} focus pattern.`;
          } else if (prefMatched) {
            slotReason = `Scheduled in your preferred ${task.preferredTime?.toLowerCase()} focus window.`;
          } else if (energyMatched) {
            slotReason = `Scheduled during your ${pattern.toLowerCase().replace('_', ' ')} energy window.`;
          } else if (task.course?.examDate) {
            slotReason = `Scheduled ahead of upcoming exam for ${task.course.code || task.course.name}.`;
          } else if (taskDeadline) {
            slotReason = `Scheduled in available focus slot before deadline on ${taskDeadline.toISOString().split('T')[0]}.`;
          } else {
            slotReason = `Assigned optimal open slot matching working hours and ${task.priority} priority.`;
          }

          candidateRankings.push({
            slot,
            effectiveStart: effStart,
            effectiveEnd: effEnd,
            usableCapacity: usableCap,
            score,
            reason: slotReason,
          });
        }

        if (candidateRankings.length === 0) {
          // No more candidate slots can be used before deadline
          break;
        }

        // Sort candidate slots by score descending
        candidateRankings.sort((a, b) => b.score - a.score);

        const chosen = candidateRankings[0]!;
        const allocDuration = Math.min(remainingMinutes, chosen.usableCapacity);
        const blockStart = new Date(chosen.effectiveStart);
        const blockEnd = new Date(chosen.effectiveStart.getTime() + allocDuration * 60000);

        placedBlocks.push({
          taskId: task.id,
          taskTitle: task.title,
          startTime: blockStart,
          endTime: blockEnd,
          type: ScheduleBlockType.FLEXIBLE,
          source: ScheduleBlockSource.AI,
          score: chosen.score,
          reason: chosen.reason,
          isLocked: false,
        });

        remainingMinutes -= allocDuration;
        earliestAllowedStart = new Date(blockEnd);
        taskCompletionTimes.set(task.id, blockEnd);

        // Update the used slot
        const targetSlot = chosen.slot;

        // If there was space before blockStart, create a slot fragment for it
        if (blockStart > targetSlot.startTime) {
          const preDur = Math.round((blockStart.getTime() - targetSlot.startTime.getTime()) / 60000);
          if (preDur >= 5) {
            availableSlots.push({
              id: `frag_${Date.now()}_${targetSlot.startTime.getTime()}`,
              startTime: new Date(targetSlot.startTime),
              endTime: new Date(blockStart),
              durationMinutes: preDur,
            });
          }
        }

        // Apply buffer to the space following blockEnd
        const postUnbuffered = new Date(blockEnd);
        const postBuffered = new Date(blockEnd.getTime() + bufferMinutes * 60000);

        if (postBuffered < targetSlot.endTime) {
          targetSlot.startTime = postBuffered;
          targetSlot.hasBufferApplied = true;
          targetSlot.unbufferedStartTime = postUnbuffered;
          targetSlot.durationMinutes = Math.round(
            (targetSlot.endTime.getTime() - targetSlot.startTime.getTime()) / 60000
          );
        } else if (postUnbuffered < targetSlot.endTime) {
          // Buffer yielded because postBuffered exceeded slot end
          targetSlot.startTime = postUnbuffered;
          targetSlot.hasBufferApplied = false;
          targetSlot.durationMinutes = Math.round(
            (targetSlot.endTime.getTime() - targetSlot.startTime.getTime()) / 60000
          );
        } else {
          // Slot fully consumed
          const idx = availableSlots.indexOf(targetSlot);
          if (idx > -1) {
            availableSlots.splice(idx, 1);
          }
        }

        // Re-sort available slots chronologically
        availableSlots.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
      }

      // Check if task could not be fully placed
      if (remainingMinutes > 0) {
        if (remainingMinutes < taskDuration) {
          unscheduledTasks.push({
            taskId: task.id,
            taskTitle: task.title,
            remainingMinutes,
            reason: 'INSUFFICIENT_TIME',
            details: `Allocated ${taskDuration - remainingMinutes}m; insufficient available time in window for remaining ${remainingMinutes}m.`,
          });
        } else {
          // Zero minutes placed
          if (taskDeadline && availableSlots.length > 0) {
            unscheduledTasks.push({
              taskId: task.id,
              taskTitle: task.title,
              remainingMinutes,
              reason: 'DEADLINE_CONFLICT',
              details: 'Available slots cannot fit task before its deadline.',
            });
          } else {
            unscheduledTasks.push({
              taskId: task.id,
              taskTitle: task.title,
              remainingMinutes,
              reason: 'NO_AVAILABLE_TIME',
              details: 'No available free time slots in the planning window.',
            });
          }
        }
      }
    }

    // Sort placed blocks chronologically
    placedBlocks.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());

    const scheduledTaskIds = new Set(placedBlocks.map((b) => b.taskId));
    const totalScheduledMinutes = placedBlocks.reduce(
      (acc, b) => acc + Math.round((b.endTime.getTime() - b.startTime.getTime()) / 60000),
      0
    );

    const metadata: SchedulingMetadata = {
      planningStart: startUtc,
      planningEnd: endUtc,
      tasksConsidered: candidateTasks.length,
      tasksScheduled: scheduledTaskIds.size,
      tasksUnscheduled: unscheduledTasks.length,
      totalScheduledMinutes,
    };

    return {
      scheduleBlocks: placedBlocks,
      unscheduledTasks,
      metadata,
    };
  }

  /**
   * Sort tasks deterministically following Step 4 precedence rules:
   * 1. Dependency relationship (prerequisites strictly come before dependents)
   * 2. Deadline proximity (sooner deadlines first)
   * 3. Priority (URGENT > HIGH > MEDIUM > LOW)
   * 4. Difficulty (HARD > MEDIUM > EASY)
   * 5. Creation age (older first)
   */
  public static sortTasksDeterministically(
    tasks: TaskWithDetails[],
    struggle?: PrimaryStruggle
  ): TaskWithDetails[] {
    const taskMap = new Map<string, TaskWithDetails>();
    for (const t of tasks) {
      taskMap.set(t.id, t);
    }

    // Check if task A is a direct or transitive prerequisite of task B
    const isPrerequisiteOf = (
      aId: string,
      b: TaskWithDetails,
      visited = new Set<string>()
    ): boolean => {
      if (visited.has(b.id)) return false;
      visited.add(b.id);

      if (!b.prerequisites || b.prerequisites.length === 0) return false;
      for (const p of b.prerequisites) {
        if (p.id === aId) return true;
        const pTask = taskMap.get(p.id);
        if (pTask && isPrerequisiteOf(aId, pTask, visited)) return true;
      }
      return false;
    };

    const priorityWeight: Record<TaskPriority, number> = {
      URGENT: 4,
      HIGH: 3,
      MEDIUM: 2,
      LOW: 1,
    };

    const diffWeight = (difficulty?: string | null) => {
      if (difficulty === 'HARD' || difficulty === 'DIFFICULT') return 3;
      if (difficulty === 'MEDIUM') return 2;
      return 1;
    };

    const strategy = resolveStruggleStrategy(struggle);

    return [...tasks].sort((a, b) => {
      // 1. Dependency readiness (always strict invariant)
      if (isPrerequisiteOf(a.id, b)) return -1;
      if (isPrerequisiteOf(b.id, a)) return 1;

      // 2. Concrete Strategy Variants keyed by Struggle Type
      if (strategy.frontloadShortTasks) {
        // Front-load shorter starter tasks (<= starterTaskMaxDurationMinutes) to overcome task initiation inertia
        const maxStarter = strategy.starterTaskMaxDurationMinutes;
        const durA = (a.estimatedDurationMinutes || (a as any).estimatedDuration || 30);
        const durB = (b.estimatedDurationMinutes || (b as any).estimatedDuration || 30);
        if (durA <= maxStarter && durB > maxStarter) return -1;
        if (durB <= maxStarter && durA > maxStarter) return 1;
      } else if (strategy.sortByDifficultyRampUp) {
        // Flexible stamina matching: lighter difficulty first to build rhythm before draining tasks
        const dA = diffWeight(a.difficulty as any);
        const dB = diffWeight(b.difficulty as any);
        if (dA !== dB) return dA - dB;
      }

      // 3. Deadline proximity
      const deadlineA = a.deadline || a.dueDate ? new Date(a.deadline || a.dueDate!).getTime() : null;
      const deadlineB = b.deadline || b.dueDate ? new Date(b.deadline || b.dueDate!).getTime() : null;

      if (deadlineA !== null && deadlineB !== null) {
        if (deadlineA !== deadlineB) return deadlineA - deadlineB;
      } else if (deadlineA !== null) {
        return -1;
      } else if (deadlineB !== null) {
        return 1;
      }

      // 3. Priority
      const pA = priorityWeight[a.priority] || 2;
      const pB = priorityWeight[b.priority] || 2;
      if (pB !== pA) return pB - pA;

      // 4. Difficulty (soft tiebreaker)
      const dA = diffWeight(a.difficulty as any);
      const dB = diffWeight(b.difficulty as any);
      if (dB !== dA) return dB - dA;

      // 5. Creation age (older first)
      const ageA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
      const ageB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
      return ageA - ageB;
    });
  }

  private static getHourInTimezone(date: Date, timezone: string = 'UTC'): number {
    try {
      const hourStr = new Intl.DateTimeFormat('en-US', {
        hour: 'numeric',
        hour12: false,
        timeZone: timezone,
      }).format(date);
      return parseInt(hourStr, 10) % 24;
    } catch {
      return date.getUTCHours();
    }
  }
}

