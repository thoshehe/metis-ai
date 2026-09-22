import {
  GoalStatus,
  TaskStatus,
  TaskPriority,
  TaskType,
  TaskCategory,
  AutonomyLevel,
  ScheduleBlockStatus,
  ScheduleBlockType,
  ReplanTrigger,
  ReplanUserAction,
  DayOfWeek,
} from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { NotFoundError, BadRequestError } from '../../core/errors/appError.js';
import { GoalDecompositionService } from '../../engines/ai/goalDecomposition.service.js';
import { ReflectionService } from '../reflection/reflection.service.js';
import { PlannerService } from '../planner/planner.service.js';
import { ConstraintSchedulerEngine } from '../../engines/scheduler/scheduler.engine.js';
import {
  GoalFeasibilityStatus,
  GoalFeasibilityResult,
  GoalProgressResult,
  GoalPlanPreview,
  GoalPlanExecutionResult,
} from './goalPlanning.types.js';

export class GoalPlanningService {
  // Configurable final review buffer margin (§7 step 2: default 20%)
  public static readonly DEFAULT_BUFFER_PERCENT = 0.20;

  /**
   * Section 5: Semantic & Structural Validation
   */
  public static validateDecomposedDrafts(
    tasks: Array<{ title: string; estimatedDurationMinutes: number; priority?: any; category?: any }>
  ): void {
    if (!tasks || tasks.length === 0) {
      throw new BadRequestError('Goal decomposition must contain at least one task.');
    }
    for (let i = 0; i < tasks.length; i++) {
      const t = tasks[i];
      if (!t.title || typeof t.title !== 'string' || t.title.trim().length === 0) {
        throw new BadRequestError(`Validation failure: Task at index ${i} has a missing or empty title.`);
      }
      if (!t.estimatedDurationMinutes || typeof t.estimatedDurationMinutes !== 'number' || t.estimatedDurationMinutes <= 0) {
        throw new BadRequestError(`Validation failure: Task "${t.title}" has invalid duration (${t.estimatedDurationMinutes}). Duration must be positive.`);
      }
    }
  }

  /**
   * Section 5 & 8: Dependency Cycle Detection (Kahn's algorithm)
   */
  public static detectCyclesKahn(
    tasks: Array<{ title: string; dependsOnIndices?: number[] }>
  ): number[] {
    const n = tasks.length;
    const inDegree: number[] = new Array(n).fill(0);
    const adj: Map<number, number[]> = new Map();
    for (let i = 0; i < n; i++) adj.set(i, []);

    for (let i = 0; i < n; i++) {
      const prereqIndices = tasks[i].dependsOnIndices || [];
      for (const p of prereqIndices) {
        if (p === i) {
          throw new BadRequestError(`Validation failure: Task "${tasks[i].title}" cannot depend on itself.`);
        }
        if (p < 0 || p >= n) {
          throw new BadRequestError(`Validation failure: Task "${tasks[i].title}" has out-of-bounds dependency index ${p}.`);
        }
        adj.get(p)!.push(i);
        inDegree[i]++;
      }
    }

    const queue: number[] = [];
    for (let i = 0; i < n; i++) {
      if (inDegree[i] === 0) queue.push(i);
    }

    let visitedCount = 0;
    const topoOrder: number[] = [];
    while (queue.length > 0) {
      const u = queue.shift()!;
      topoOrder.push(u);
      visitedCount++;
      for (const v of adj.get(u)!) {
        inDegree[v]--;
        if (inDegree[v] === 0) queue.push(v);
      }
    }

    if (visitedCount < n) {
      throw new BadRequestError('Circular dependency detected in goal decomposition tasks. Dependencies must form an acyclic graph.');
    }

    return topoOrder;
  }

  /**
   * Section 7: Deterministic Backward Deadline Derivation
   */
  public static deriveBackwardDeadlines(
    tasks: Array<{ title: string; estimatedDurationMinutes: number; dependsOnIndices?: number[]; category?: any }>,
    targetDate: Date,
    now: Date = new Date(),
    durationFactor: number = 1.0,
    bufferPercent: number = GoalPlanningService.DEFAULT_BUFFER_PERCENT
  ): Array<{ derivedDeadline: Date; backwardInfeasible: boolean }> {
    const n = tasks.length;
    const topoOrder = this.detectCyclesKahn(tasks);

    // Build adjacency: prereq -> dependents
    const adj: Map<number, number[]> = new Map();
    for (let i = 0; i < n; i++) adj.set(i, []);
    for (let i = 0; i < n; i++) {
      const prereqs = tasks[i].dependsOnIndices || [];
      for (const p of prereqs) {
        adj.get(p)!.push(i);
      }
    }

    // Step 2: Review buffer on total goal horizon (configurable per struggle)
    const horizonMs = Math.max(0, targetDate.getTime() - now.getTime());
    const bufferMs = Math.round(horizonMs * bufferPercent);
    const effectiveTargetMs = targetDate.getTime() - bufferMs;
    const effectiveTarget = new Date(effectiveTargetMs);

    const effectiveDurations = tasks.map((t) =>
      Math.round(t.estimatedDurationMinutes * durationFactor)
    );

    const derived: (Date | null)[] = new Array(n).fill(null);
    const results: Array<{ derivedDeadline: Date; backwardInfeasible: boolean }> = new Array(n);

    // Step 3 & 4: Reverse topological order walk
    const reversedTopo = [...topoOrder].reverse();

    for (const u of reversedTopo) {
      const dependentIndices = adj.get(u)!;

      if (dependentIndices.length === 0) {
        // Terminal task receives effectiveTarget
        derived[u] = new Date(effectiveTarget.getTime());
      } else {
        // Prerequisite must finish before dependent starts
        let minRequiredFinishMs = Infinity;
        for (const d of dependentIndices) {
          const depDeadline = derived[d]!;
          const depDurationMs = effectiveDurations[d] * 60 * 1000;
          const requiredFinishMs = depDeadline.getTime() - depDurationMs;
          if (requiredFinishMs < minRequiredFinishMs) {
            minRequiredFinishMs = requiredFinishMs;
          }
        }
        derived[u] = new Date(minRequiredFinishMs);
      }
    }

    for (let i = 0; i < n; i++) {
      const dline = derived[i] || effectiveTarget;
      results[i] = {
        derivedDeadline: dline,
        backwardInfeasible: dline.getTime() < now.getTime(),
      };
    }

    return results;
  }

  /**
   * Section 9.2: Feasibility Threshold Banding
   */
  public static classifyFeasibility(ratio: number): GoalFeasibilityStatus {
    if (ratio >= 1.25) return 'FEASIBLE';
    if (ratio >= 1.0) return 'AT_RISK';
    return 'INFEASIBLE';
  }

  /**
   * Section 12: Compute Authoritative Progress Metrics
   */
  public static computeProgressMetrics(
    tasks: Array<{ id?: string; status?: TaskStatus; estimatedDurationMinutes?: number; estimatedDuration?: number }>
  ) {
    const totalTasks = tasks.length;
    if (totalTasks === 0) {
      return {
        progress: 0,
        weightedProgress: 0,
        completedTasksCount: 0,
        remainingTasksCount: 0,
        remainingWorkloadMinutes: 0,
        totalMinutes: 0,
        completedMinutes: 0,
      };
    }

    const completedTasks = tasks.filter((t) => t.status === TaskStatus.COMPLETED);
    const completedCount = completedTasks.length;
    const remainingTasksCount = totalTasks - completedCount;
    const progress = Math.round((completedCount / totalTasks) * 100);

    const totalMinutes = tasks.reduce(
      (sum, t) => sum + (t.estimatedDurationMinutes || t.estimatedDuration || 30),
      0
    );
    const completedMinutes = completedTasks.reduce(
      (sum, t) => sum + (t.estimatedDurationMinutes || t.estimatedDuration || 30),
      0
    );
    const remainingWorkloadMinutes = Math.max(0, totalMinutes - completedMinutes);
    const weightedProgress = totalMinutes > 0 ? Math.round((completedMinutes / totalMinutes) * 100) : 0;

    return {
      progress,
      weightedProgress,
      completedTasksCount: completedCount,
      remainingTasksCount,
      remainingWorkloadMinutes,
      totalMinutes,
      completedMinutes,
    };
  }

  /**
   * Section 4 & 5: Decomposes a goal into validated tasks with Section 7 backward-derived deadlines
   */
  public static async decomposeGoal(
    userId: string,
    goalId: string,
    options?: {
      autoPersist?: boolean;
      now?: Date;
    }
  ) {
    const goal = await prisma.goal.findFirst({
      where: { id: goalId, userId },
      include: { course: true },
    });

    if (!goal) throw new NotFoundError('Goal not found');

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true },
    });

    const now = options?.now ? new Date(options.now) : new Date();

    // 1. Call decomposition engine
    let decompositionResult;
    try {
      decompositionResult = await GoalDecompositionService.decomposeGoal({
        goalTitle: goal.title,
        goalDescription: goal.description || undefined,
        targetDate: goal.targetDate,
        userContext: {
          userName: user?.name,
          timezone: user?.timezone,
          energyPattern: user?.preferences?.energyPattern,
          primaryStruggle: user?.preferences?.primaryStruggle || undefined,
          workHours: `${user?.preferences?.workHoursStart || '09:00'} - ${user?.preferences?.workHoursEnd || '17:30'}`,
          courseName: goal.course?.name,
          courseExamDate: goal.course?.examDate,
        },
      });
    } catch (err: any) {
      throw new BadRequestError(`Goal decomposition failed: ${err.message || 'LLM service unavailable'}`);
    }

    if (!decompositionResult || !decompositionResult.tasks || decompositionResult.tasks.length === 0) {
      throw new BadRequestError('Goal decomposition failed to produce any milestone tasks. Please clarify the goal scope.');
    }

    const rawTasks = decompositionResult.tasks;

    // 2. Validation
    this.validateDecomposedDrafts(rawTasks as any);

    // 3. Cycle Detection
    this.detectCyclesKahn(rawTasks as any);

    // 4. Backward Deadline Derivation
    const profile = await ReflectionService.getDerivedPlanningProfile(userId);
    const overallFactor = profile.durationAdjustmentFactor || 1.0;

    const n = rawTasks.length;
    let derivedDeadlines: (Date | null)[] = new Array(n).fill(null);
    let chainInfeasible = false;

    if (goal.targetDate) {
      const targetDate = new Date(goal.targetDate);
      if (targetDate <= now) {
        throw new BadRequestError('Goal target date is already in the past.');
      }

      // Condition review buffer margin on primaryStruggle
      const struggle = user?.preferences?.primaryStruggle;
      let bufferPercent = GoalPlanningService.DEFAULT_BUFFER_PERCENT;
      if (struggle === 'PROCRASTINATION') {
        bufferPercent = 0.35; // Earlier internal deadlines than real deadline
      } else if (struggle === 'DEADLINE_ANXIETY') {
        bufferPercent = 0.30; // Visible safety slack buffer
      }

      const backwardResults = this.deriveBackwardDeadlines(
        rawTasks as any,
        targetDate,
        now,
        overallFactor,
        bufferPercent
      );

      derivedDeadlines = backwardResults.map((r) => r.derivedDeadline);
      chainInfeasible = backwardResults.some((r) => r.backwardInfeasible);
    }

    // 5. Section 6.1 Atomic Persistence
    const shouldPersist = options?.autoPersist !== false;
    let persistedTasks: any[] = [];

    if (shouldPersist) {
      persistedTasks = await prisma.$transaction(async (tx) => {
        // Remove prior uncompleted draft tasks belonging to this goal
        await tx.task.deleteMany({
          where: {
            goalId: goal.id,
            userId,
            status: { in: [TaskStatus.PENDING, TaskStatus.SCHEDULED] },
            scheduleBlocks: { none: { status: ScheduleBlockStatus.COMPLETED } },
          },
        });

        // Step 1: Create all tasks in transaction
        const createdTaskRecords: any[] = [];
        for (let i = 0; i < n; i++) {
          const t = rawTasks[i];
          const rec = await tx.task.create({
            data: {
              userId,
              goalId: goal.id,
              courseId: goal.courseId || null,
              title: t.title.trim(),
              description: t.description?.trim() || null,
              category: t.category || TaskCategory.STUDY,
              taskType: t.taskType || TaskType.STUDY,
              estimatedDuration: t.estimatedDurationMinutes,
              estimatedDurationMinutes: t.estimatedDurationMinutes,
              priority: t.priority || TaskPriority.MEDIUM,
              status: TaskStatus.PENDING,
              deadline: derivedDeadlines[i],
              dueDate: derivedDeadlines[i],
            },
          });
          createdTaskRecords.push(rec);
        }

        // Step 2: Connect prerequisite relationships
        for (let i = 0; i < n; i++) {
          const prereqIndices = rawTasks[i].dependsOnIndices || [];
          if (prereqIndices.length > 0) {
            const prereqIds = prereqIndices.map((pIdx) => createdTaskRecords[pIdx].id);
            await tx.task.update({
              where: { id: createdTaskRecords[i].id },
              data: {
                prerequisites: {
                  connect: prereqIds.map((id) => ({ id })),
                },
              },
            });
          }
        }

        // Step 3: Update Goal status
        await tx.goal.update({
          where: { id: goal.id },
          data: {
            status: GoalStatus.DECOMPOSED,
          },
        });

        // Re-fetch complete created tasks with dependencies
        return tx.task.findMany({
          where: { goalId: goal.id, userId },
          include: { prerequisites: true, dependents: true },
          orderBy: { createdAt: 'asc' },
        });
      });
    }

    return {
      goalId: goal.id,
      goalTitle: goal.title,
      targetDate: goal.targetDate?.toISOString(),
      tasksCount: rawTasks.length,
      tasks: persistedTasks.length > 0 ? persistedTasks : rawTasks.map((t, idx) => ({
        ...t,
        deadline: derivedDeadlines[idx],
        derivedDeadline: derivedDeadlines[idx]?.toISOString(),
      })),
      summary: decompositionResult.summary,
      chainInfeasible,
    };
  }

  /**
   * Section 9: Capacity & Feasibility Evaluation
   */
  public static async evaluateGoalFeasibility(
    userId: string,
    goalId: string,
    nowDate?: Date
  ): Promise<GoalFeasibilityResult> {
    const goal = await prisma.goal.findFirst({
      where: { id: goalId, userId },
      include: {
        tasks: {
          include: { prerequisites: true, dependents: true, scheduleBlocks: true },
        },
      },
    });

    if (!goal) throw new NotFoundError('Goal not found');

    const now = nowDate ? new Date(nowDate) : new Date();

    if (!goal.targetDate) {
      return {
        status: 'UNSCHEDULED',
        ratio: 1.0,
        workloadMinutes: 0,
        availableCapacityMinutes: 0,
        bottlenecks: ['Goal does not have a target completion date set.'],
      };
    }

    const targetDate = new Date(goal.targetDate);
    const incompleteTasks = goal.tasks.filter((t) => t.status !== TaskStatus.COMPLETED);

    // 1. Calculate Goal Workload with Phase 5 duration factor
    const profile = await ReflectionService.getDerivedPlanningProfile(userId);
    const overallFactor = profile.durationAdjustmentFactor || 1.0;
    const catFactors = profile.categoryAdjustmentFactors || {};

    let goalWorkloadMinutes = 0;
    for (const t of incompleteTasks) {
      const factor = catFactors[t.category] || overallFactor;
      goalWorkloadMinutes += Math.round((t.estimatedDurationMinutes || 30) * factor);
    }

    // 2. Calculate Available Capacity before target date net of fixed events, locked blocks, and OTHER commitments
    const [availabilities, calendarEvents, scheduleBlocks] = await Promise.all([
      prisma.availability.findMany({ where: { userId } }),
      prisma.calendarEvent.findMany({
        where: {
          userId,
          startTime: { lt: targetDate },
          endTime: { gt: now },
        },
      }),
      prisma.scheduleBlock.findMany({
        where: {
          userId,
          startTime: { lt: targetDate },
          endTime: { gt: now },
        },
        include: { task: true },
      }),
    ]);

    const totalAvailableMinutes = this.calculateTotalAvailableMinutes(availabilities, now, targetDate);

    const fixedEventMinutes = calendarEvents
      .filter((e) => e.eventType === 'FIXED_EVENT')
      .reduce((sum, e) => {
        const s = Math.max(e.startTime.getTime(), now.getTime());
        const f = Math.min(e.endTime.getTime(), targetDate.getTime());
        return sum + Math.max(0, Math.round((f - s) / 60000));
      }, 0);

    const lockedBlockMinutes = scheduleBlocks
      .filter((b) => b.isLocked || b.type === ScheduleBlockType.FIXED)
      .reduce((sum, b) => {
        const s = Math.max(b.startTime.getTime(), now.getTime());
        const f = Math.min(b.endTime.getTime(), targetDate.getTime());
        return sum + Math.max(0, Math.round((f - s) / 60000));
      }, 0);

    // Other already-committed study sessions not belonging to this goal (§9.1)
    const goalTaskIds = new Set(goal.tasks.map((t) => t.id));
    const otherCommittedMinutes = scheduleBlocks
      .filter(
        (b) =>
          !b.isLocked &&
          b.type !== ScheduleBlockType.FIXED &&
          (b.status === ScheduleBlockStatus.PLANNED || b.status === ScheduleBlockStatus.COMPLETED) &&
          b.taskId &&
          !goalTaskIds.has(b.taskId)
      )
      .reduce((sum, b) => {
        const s = Math.max(b.startTime.getTime(), now.getTime());
        const f = Math.min(b.endTime.getTime(), targetDate.getTime());
        return sum + Math.max(0, Math.round((f - s) / 60000));
      }, 0);

    const availableCapacityMinutes = Math.max(
      0,
      totalAvailableMinutes - fixedEventMinutes - lockedBlockMinutes - otherCommittedMinutes
    );

    // 3. Feasibility ratio (§9.2)
    const ratio =
      goalWorkloadMinutes > 0
        ? Math.round((availableCapacityMinutes / goalWorkloadMinutes) * 100) / 100
        : 2.0;

    const status = this.classifyFeasibility(ratio);
    const bottlenecks: string[] = [];

    if (status === 'INFEASIBLE') {
      bottlenecks.push(
        `Aggregate capacity deficit: Goal requires ${goalWorkloadMinutes}m but only ${availableCapacityMinutes}m capacity remains before ${targetDate.toISOString().substring(0, 10)}.`
      );
    } else if (status === 'AT_RISK') {
      bottlenecks.push(
        `Tight schedule: Available capacity (${availableCapacityMinutes}m) exceeds workload (${goalWorkloadMinutes}m) by less than 25% safety margin (ratio: ${ratio}).`
      );
    }

    // 4. Section 9.2.1 Hard Scheduling Feasibility Check
    let unplacedCount = 0;
    if (incompleteTasks.length > 0 && availableCapacityMinutes >= goalWorkloadMinutes) {
      try {
        const trialResult = ConstraintSchedulerEngine.scheduleDeterministic({
          userId,
          userTimezone: 'UTC',
          tasks: incompleteTasks as any,
          availability: availabilities as any,
          calendarEvents: calendarEvents as any,
          existingScheduleBlocks: scheduleBlocks as any,
          planningWindow: {
            startDate: now,
            endDate: targetDate,
          },
        });

        unplacedCount = trialResult.unscheduledTasks.length;
        if (unplacedCount > 0 && status === 'FEASIBLE') {
          bottlenecks.push(
            `Hard scheduling conflict: ${unplacedCount} task(s) could not be placed due to prerequisite chains or fixed event blocks.`
          );
        }
      } catch (err: any) {
        // Scheduler trial failure fallback
      }
    }

    // Update goal feasibility in DB
    await prisma.goal.update({
      where: { id: goal.id },
      data: {
        feasibilityStatus: status,
        feasibilityRatio: ratio,
        feasibilityDetails: {
          workloadMinutes: goalWorkloadMinutes,
          availableCapacityMinutes,
          unplacedCount,
          bottlenecks,
        },
      },
    });

    return {
      status,
      ratio,
      workloadMinutes: goalWorkloadMinutes,
      availableCapacityMinutes,
      targetDate: targetDate.toISOString(),
      unplacedCount,
      bottlenecks,
    };
  }

  /**
   * Section 10 & 11: Plan and Schedule Goal
   */
  public static async planGoal(
    userId: string,
    goalId: string,
    options?: {
      autoSchedule?: boolean;
      drafts?: Array<{
        title: string;
        description?: string;
        estimatedDurationMinutes: number;
        priority?: any;
        category?: any;
        taskType?: any;
        dependsOnIndices?: number[];
      }>;
      targetDate?: string;
      confirm?: boolean;
      now?: Date;
    }
  ): Promise<GoalPlanExecutionResult> {
    let goal = await prisma.goal.findFirst({
      where: { id: goalId, userId },
      include: { tasks: { include: { prerequisites: true } }, course: true },
    });

    if (!goal) throw new NotFoundError('Goal not found');

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true },
    });

    const autonomyLevel = user?.preferences?.autonomyLevel || AutonomyLevel.SUGGEST_ONLY;
    const now = options?.now ? new Date(options.now) : new Date();

    // 0. If targetDate is provided, update goal
    if (options?.targetDate) {
      goal = await prisma.goal.update({
        where: { id: goal.id },
        data: { targetDate: new Date(options.targetDate) },
        include: { tasks: { include: { prerequisites: true } }, course: true },
      });
    }

    // 1. If drafts are passed or goal has no tasks, decompose and persist them
    if (options?.drafts && options.drafts.length > 0) {
      const rawTasks = options.drafts;
      this.validateDecomposedDrafts(rawTasks);
      this.detectCyclesKahn(rawTasks);

      const targetDate = goal.targetDate ? new Date(goal.targetDate) : new Date(now.getTime() + 14 * 86400000);
      const profile = await ReflectionService.getDerivedPlanningProfile(userId);
      const overallFactor = profile.durationAdjustmentFactor || 1.0;

      const userPref = await prisma.userPreferences.findUnique({ where: { userId } });
      let bufferPercent = GoalPlanningService.DEFAULT_BUFFER_PERCENT;
      if (userPref?.primaryStruggle === 'PROCRASTINATION') {
        bufferPercent = 0.35;
      } else if (userPref?.primaryStruggle === 'DEADLINE_ANXIETY') {
        bufferPercent = 0.30;
      }

      const derivedResults = this.deriveBackwardDeadlines(rawTasks, targetDate, now, overallFactor, bufferPercent);
      const derivedDeadlines = derivedResults.map((r) => r.derivedDeadline);

      const n = rawTasks.length;
      await prisma.$transaction(async (tx) => {
        // Delete previous uncompleted tasks
        await tx.task.deleteMany({
          where: {
            goalId: goal!.id,
            userId,
            status: { in: [TaskStatus.PENDING, TaskStatus.SCHEDULED] },
            scheduleBlocks: { none: { status: ScheduleBlockStatus.COMPLETED } },
          },
        });

        const createdTasks: any[] = [];
        for (let i = 0; i < n; i++) {
          const t = rawTasks[i];
          const rec = await tx.task.create({
            data: {
              userId,
              goalId: goal!.id,
              courseId: goal!.courseId || null,
              title: t.title.trim(),
              description: t.description?.trim() || null,
              category: t.category || TaskCategory.STUDY,
              taskType: t.taskType || TaskType.STUDY,
              estimatedDuration: t.estimatedDurationMinutes,
              estimatedDurationMinutes: t.estimatedDurationMinutes,
              priority: t.priority || TaskPriority.MEDIUM,
              status: TaskStatus.PENDING,
              deadline: derivedDeadlines[i],
              dueDate: derivedDeadlines[i],
            },
          });
          createdTasks.push(rec);
        }

        for (let i = 0; i < n; i++) {
          const prereqIndices = rawTasks[i].dependsOnIndices || [];
          if (prereqIndices.length > 0) {
            const prereqIds = prereqIndices.map((pIdx) => createdTasks[pIdx].id);
            await tx.task.update({
              where: { id: createdTasks[i].id },
              data: {
                prerequisites: {
                  connect: prereqIds.map((id) => ({ id })),
                },
              },
            });
          }
        }

        await tx.goal.update({
          where: { id: goal!.id },
          data: { status: GoalStatus.DECOMPOSED },
        });
      });

      // Reload goal with created tasks
      goal = await prisma.goal.findFirst({
        where: { id: goalId, userId },
        include: { tasks: { include: { prerequisites: true } }, course: true },
      })!;
    } else if (goal.tasks.length === 0) {
      await this.decomposeGoal(userId, goalId, { autoPersist: true, now });
      goal = await prisma.goal.findFirst({
        where: { id: goalId, userId },
        include: { tasks: { include: { prerequisites: true } }, course: true },
      })!;
    }

    if (!goal) throw new NotFoundError('Goal not found');

    // 2. Evaluate Feasibility
    const feasibility = await this.evaluateGoalFeasibility(userId, goalId, now);

    // 3. Determine schedule commitment permission
    let shouldCommitSchedule = false;
    let previewOnly = false;
    let requiresConfirmation = false;
    let message = '';

    if (feasibility.status === 'INFEASIBLE') {
      shouldCommitSchedule = false;
      previewOnly = true;
      message = `Goal plan is INFEASIBLE: Required workload (${feasibility.workloadMinutes}m) exceeds available capacity (${feasibility.availableCapacityMinutes}m). Schedule blocks were NOT committed.`;
    } else if (feasibility.status === 'AT_RISK') {
      if (autonomyLevel === AutonomyLevel.AUTO_SCHEDULE && options?.autoSchedule !== false) {
        shouldCommitSchedule = true;
        message = `Goal plan is AT_RISK (capacity ratio ${feasibility.ratio.toFixed(2)}x). Scheduled automatically under AUTO_SCHEDULE autonomy.`;
      } else if (options?.confirm || options?.autoSchedule) {
        shouldCommitSchedule = true;
        message = `Goal plan is AT_RISK. Committed to calendar per user instruction.`;
      } else {
        shouldCommitSchedule = false;
        previewOnly = true;
        requiresConfirmation = true;
        message = `Goal plan is AT_RISK. Confirmation required to commit schedule to calendar.`;
      }
    } else {
      // FEASIBLE
      if (autonomyLevel === AutonomyLevel.AUTO_SCHEDULE || options?.autoSchedule || options?.confirm) {
        shouldCommitSchedule = true;
        message = `Goal plan is FEASIBLE. Generated and committed schedule blocks to calendar.`;
      } else {
        shouldCommitSchedule = false;
        previewOnly = true;
        message = `Goal plan is FEASIBLE. Preview generated. Ready for confirmation.`;
      }
    }

    // MANUAL autonomy strictly enforces confirmation
    if (autonomyLevel === AutonomyLevel.MANUAL && !options?.confirm) {
      shouldCommitSchedule = false;
      previewOnly = true;
      requiresConfirmation = true;
      message = `Autonomy level is MANUAL. Schedule preview generated; explicit confirmation required to commit.`;
    }

    // 4. Generate schedule blocks if shouldCommitSchedule
    let createdBlocks: any[] = [];
    let auditEventId: string | undefined;

    if (shouldCommitSchedule) {
      const incompleteTasks = goal.tasks.filter((t) => t.status !== TaskStatus.COMPLETED);
      if (incompleteTasks.length > 0) {
        const planEnd = goal.targetDate ? new Date(goal.targetDate) : new Date(now.getTime() + 14 * 86400000);
        const planResult = await PlannerService.generatePlan(userId, {
          startDate: now.toISOString(),
          endDate: planEnd.toISOString(),
          taskIds: incompleteTasks.map((t) => t.id),
          useReflectionProfile: true,
        });
        createdBlocks = (planResult.createdBlocks && planResult.createdBlocks.length > 0)
          ? planResult.createdBlocks
          : (planResult.scheduleBlocks || []);

        const validBlockIds = createdBlocks.map((b: any) => b.id).filter((id): id is string => typeof id === 'string' && id.length > 0);

        // Audit log for AUTO_SCHEDULE
        if (autonomyLevel === AutonomyLevel.AUTO_SCHEDULE && createdBlocks.length > 0) {
          const auditEvent = await prisma.replanEvent.create({
            data: {
              userId,
              triggeredBy: ReplanTrigger.SCHEDULE_DRIFT,
              affectedTaskIds: incompleteTasks.map((t) => t.id),
              reason: `[AUTO_SCHEDULE] Scheduled goal "${goal.title}" across ${createdBlocks.length} block(s).`,
              userAction: ReplanUserAction.ACCEPTED,
              affectedWindowStart: now,
              affectedWindowEnd: goal.targetDate || new Date(now.getTime() + 7 * 86400000),
              newScheduleBlockIds: validBlockIds,
              metadata: {
                goalId: goal.id,
                feasibilityStatus: feasibility.status,
                feasibilityRatio: feasibility.ratio,
              },
            },
          });
          auditEventId = auditEvent.id;
        }

        await prisma.goal.update({
          where: { id: goal.id },
          data: { status: GoalStatus.PLANNED },
        });
      }
    }

    const reloadedGoal = await prisma.goal.findFirst({
      where: { id: goalId, userId },
      include: { tasks: { include: { prerequisites: true } }, course: true },
    });

    return {
      goalId,
      goal: reloadedGoal,
      tasks: reloadedGoal?.tasks || [],
      scheduleBlocks: createdBlocks,
      scheduleCommitted: shouldCommitSchedule,
      feasibilityStatus: feasibility.status,
      feasibilityRatio: feasibility.ratio,
      totalWorkloadMinutes: feasibility.workloadMinutes,
      availableCapacityMinutes: feasibility.availableCapacityMinutes,
      feasibility,
      scheduledBlocksCount: createdBlocks.length,
      auditEventId,
      previewOnly,
      requiresConfirmation,
      message,
    };
  }

  /**
   * Section 12: Get Goal Progress
   */
  public static async getGoalProgress(userId: string, goalId: string): Promise<GoalProgressResult> {
    const goal = await prisma.goal.findFirst({
      where: { id: goalId, userId },
      include: { tasks: true },
    });

    if (!goal) throw new NotFoundError('Goal not found');

    const totalTasks = goal.tasks.length;
    const completedTasks = goal.tasks.filter((t) => t.status === TaskStatus.COMPLETED);
    const completedCount = completedTasks.length;
    const remainingTasks = totalTasks - completedCount;

    const metrics = this.computeProgressMetrics(goal.tasks);

    // Mark completed if all tasks are completed
    if (totalTasks > 0 && completedCount === totalTasks && goal.status !== GoalStatus.COMPLETED) {
      await prisma.goal.update({
        where: { id: goal.id },
        data: { status: GoalStatus.COMPLETED },
      });
    }

    return {
      goalId: goal.id,
      goalTitle: goal.title,
      status: totalTasks > 0 && completedCount === totalTasks ? GoalStatus.COMPLETED : goal.status,
      totalTasks,
      completedTasks: completedCount,
      remainingTasks,
      totalTasksCount: totalTasks,
      completedTasksCount: completedCount,
      remainingTasksCount: remainingTasks,
      progress: metrics.progress,
      weightedProgress: metrics.weightedProgress,
      totalMinutes: metrics.totalMinutes,
      completedMinutes: metrics.completedMinutes,
      remainingMinutes: metrics.remainingWorkloadMinutes,
    };
  }

  /**
   * Section 13: Goal Planning Preview
   */
  public static async getGoalPlanPreview(userId: string, goalId: string): Promise<GoalPlanPreview> {
    const goal = await prisma.goal.findFirst({
      where: { id: goalId, userId },
      include: {
        tasks: {
          include: { prerequisites: true },
          orderBy: { deadline: 'asc' },
        },
      },
    });

    if (!goal) throw new NotFoundError('Goal not found');

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true },
    });

    const autonomyLevel = user?.preferences?.autonomyLevel || AutonomyLevel.SUGGEST_ONLY;
    const feasibility = await this.evaluateGoalFeasibility(userId, goalId);

    const canCommit = feasibility.status === 'FEASIBLE' || (feasibility.status === 'AT_RISK' && autonomyLevel === AutonomyLevel.AUTO_SCHEDULE);

    return {
      goalId: goal.id,
      goalTitle: goal.title,
      targetDate: goal.targetDate?.toISOString(),
      taskCount: goal.tasks.length,
      estimatedWorkloadMinutes: feasibility.workloadMinutes,
      availableCapacityMinutes: feasibility.availableCapacityMinutes,
      feasibility,
      canCommit,
      autonomyLevel,
      tasks: goal.tasks.map((t) => ({
        id: t.id,
        title: t.title,
        estimatedDurationMinutes: t.estimatedDurationMinutes,
        deadline: t.deadline?.toISOString(),
        priority: t.priority,
        prerequisiteCount: t.prerequisites.length,
      })),
    };
  }

  /**
   * Section 14: Goal Update with Target Date Handling & Replan
   */
  public static async updateGoal(
    userId: string,
    goalId: string,
    input: {
      title?: string;
      description?: string | null;
      targetDate?: string | null;
      status?: GoalStatus;
    }
  ) {
    const goal = await prisma.goal.findFirst({
      where: { id: goalId, userId },
      include: { tasks: true },
    });

    if (!goal) throw new NotFoundError('Goal not found');

    const updated = await prisma.goal.update({
      where: { id: goalId },
      data: {
        ...(input.title && { title: input.title.trim() }),
        ...(input.description !== undefined && { description: input.description?.trim() || null }),
        ...(input.targetDate !== undefined && {
          targetDate: input.targetDate ? new Date(input.targetDate) : null,
        }),
        ...(input.status && { status: input.status }),
      },
    });

    // If target date changed, re-derive task deadlines and re-evaluate feasibility
    if (input.targetDate && goal.tasks.length > 0) {
      await this.decomposeGoal(userId, goalId, { autoPersist: true });
      await this.evaluateGoalFeasibility(userId, goalId);
    }

    return updated;
  }

  /**
   * Section 14: Cancel Goal without destroying historical records
   */
  public static async cancelGoal(userId: string, goalId: string) {
    const goal = await prisma.goal.findFirst({
      where: { id: goalId, userId },
    });

    if (!goal) throw new NotFoundError('Goal not found');

    return prisma.goal.update({
      where: { id: goalId },
      data: { status: GoalStatus.CANCELLED },
    });
  }

  // --------------------------------------------------------------------------
  // Helper: Available minutes calculation
  // --------------------------------------------------------------------------
  private static calculateTotalAvailableMinutes(availabilities: any[], start: Date, end: Date): number {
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
}
