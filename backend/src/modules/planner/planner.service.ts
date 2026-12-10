import {
  Prisma,
  ScheduleBlockSource,
  ScheduleBlockStatus,
  ScheduleBlockType,
  TaskStatus,
  EnergyPattern,
  AutonomyLevel,
} from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { BadRequestError, NotFoundError } from '../../core/errors/appError.js';
import { ConstraintSchedulerEngine } from '../../engines/scheduler/scheduler.engine.js';
import { PlanningContext, SchedulingResult, ScheduleQualityScore } from '../../engines/scheduler/types.js';
import { GeneratePlanInput } from './planner.validation.js';
import { resolveStruggleStrategy } from './struggleStrategies.js';

export class PlannerService {
  /**
   * Previews a deterministic schedule for the authenticated user within [startDate, endDate].
   * Reads the current planning context without persisting the computed placements.
   */
  public static async previewPlan(
    userId: string,
    input: GeneratePlanInput
  ): Promise<SchedulingResult> {
    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);

    if (endDate <= startDate) {
      throw new BadRequestError('endDate must be strictly after startDate');
    }

    // Load user and preferences
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    const taskWhere: Prisma.TaskWhereInput = {
      userId,
      status: { in: [TaskStatus.PENDING, TaskStatus.SCHEDULED] },
      ...(input.taskIds && input.taskIds.length > 0 && { id: { in: input.taskIds } }),
    };

    // Load planning context in parallel
    const [tasks, availability, calendarEvents, existingScheduleBlocks] = await Promise.all([
      prisma.task.findMany({
        where: taskWhere,
        include: {
          course: true,
          goal: { select: { id: true, title: true } },
          prerequisites: { select: { id: true, title: true, status: true } },
          dependents: { select: { id: true, title: true, status: true } },
        },
      }),
      prisma.availability.findMany({
        where: { userId },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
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
        orderBy: { startTime: 'asc' },
      }),
    ]);

    // Derive planning inputs from reflection if requested or provided
    const { ReflectionService, clampDurationFactor } = await import('../reflection/reflection.service.js');
    let durationAdjustmentFactor = input.durationAdjustmentFactor ? clampDurationFactor(input.durationAdjustmentFactor) : undefined;
    let categoryAdjustmentFactors: Partial<Record<string, number>> | undefined;

    if (input.useReflectionProfile) {
      const profile = await ReflectionService.getDerivedPlanningProfile(userId);
      durationAdjustmentFactor = profile.durationAdjustmentFactor;
      categoryAdjustmentFactors = profile.categoryAdjustmentFactors as any;
    }

    // Apply derived duration adjustments to candidate planning tasks in-memory only (DB records are NEVER mutated)
    const planningTasks = tasks.map((t) => {
      const catFactor =
        (categoryAdjustmentFactors && (categoryAdjustmentFactors as any)[t.category]) ||
        durationAdjustmentFactor ||
        1.0;
      if (catFactor !== 1.0) {
        const baseMins = t.estimatedDurationMinutes || t.estimatedDuration || 30;
        const adjustedMins = Math.round(baseMins * catFactor);
        return {
          ...t,
          estimatedDurationMinutes: adjustedMins,
        };
      }
      return t;
    });

    // Assemble pure PlanningContext (the scheduler engine never accesses the DB directly)
    const primaryStruggle = user.preferences?.primaryStruggle || undefined;
    const struggleStrategy = resolveStruggleStrategy(primaryStruggle);

    const context: PlanningContext = {
      userId,
      userTimezone: user.timezone || 'UTC',
      workSchedule: user.preferences ?? undefined,
      energyPattern: user.preferences?.energyPattern || user.energyPattern || EnergyPattern.BALANCED,
      primaryStruggle,
      planningWindow: { startDate, endDate },
      tasks: planningTasks as any,
      availability,
      calendarEvents,
      existingScheduleBlocks: existingScheduleBlocks.map(block => input.taskIds?.length && !input.taskIds.includes(block.taskId || '') ? { ...block, isLocked: true } : block),
      bufferMinutes: input.bufferMinutes !== undefined ? input.bufferMinutes : struggleStrategy.interTaskBufferMinutes,
    };

    // Run deterministic scheduler engine
    return ConstraintSchedulerEngine.scheduleDeterministic(context);
  }

  public static async generatePlan(userId: string, input: GeneratePlanInput): Promise<SchedulingResult & { createdBlocks: any[] }> {
    const schedulingResult = await this.previewPlan(userId, input);
    const startDate = new Date(input.startDate);
    const endDate = new Date(input.endDate);


    // Step 9: Idempotent Regeneration Strategy
    // Inside a transaction:
    // 1. Delete unlocked PLANNED generated blocks in window
    // 2. Insert new blocks
    // 3. Mark placed tasks as SCHEDULED
    const createdBlocks = await prisma.$transaction(async (tx) => {
      // Clean up previous unlocked planned blocks in this window
      await tx.scheduleBlock.deleteMany({
        where: {
          userId,
          isLocked: false,
          source: ScheduleBlockSource.AI,
          ...(input.taskIds?.length ? { taskId: { in: input.taskIds } } : {}),
          status: ScheduleBlockStatus.PLANNED,
          startTime: { gte: startDate },
          endTime: { lte: endDate },
        },
      });

      // Insert newly computed blocks
      const blocks = await Promise.all(
        schedulingResult.scheduleBlocks.map((placement) =>
          tx.scheduleBlock.create({
            data: {
              userId,
              taskId: placement.taskId,
              title: placement.taskTitle,
              startTime: placement.startTime,
              endTime: placement.endTime,
              type: placement.type || ScheduleBlockType.FLEXIBLE,
              source: ScheduleBlockSource.AI,
              reason: placement.reason,
              isLocked: false,
              status: ScheduleBlockStatus.PLANNED,
            },
            include: {
              task: {
                select: {
                  id: true,
                  title: true,
                  priority: true,
                  status: true,
                  category: true,
                  difficulty: true,
                  course: {
                    select: {
                      id: true,
                      code: true,
                      name: true,
                      color: true,
                    },
                  },
                },
              },
            },
          })
        )
      );

      // Update placed tasks to SCHEDULED
      const placedTaskIds = Array.from(
        new Set(schedulingResult.scheduleBlocks.map((b) => b.taskId))
      );
      if (placedTaskIds.length > 0) {
        await tx.task.updateMany({
          where: {
            id: { in: placedTaskIds },
            status: TaskStatus.PENDING,
          },
          data: { status: TaskStatus.SCHEDULED },
        });
      }

      return blocks;
    });

    return {
      scheduleBlocks: schedulingResult.scheduleBlocks,
      unscheduledTasks: schedulingResult.unscheduledTasks,
      metadata: schedulingResult.metadata,
      createdBlocks,
    };
  }

  /**
   * Computes deterministic Schedule Quality using ConstraintSchedulerEngine.calculateScheduleQuality
   * as the single source of truth.
   */
  public static async getScheduleQuality(userId: string): Promise<ScheduleQualityScore> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true },
    });

    if (!user) {
      throw new NotFoundError('User not found');
    }

    const preferences = user.preferences || {
      id: 'default',
      userId,
      workHoursStart: '09:00',
      workHoursEnd: '17:00',
      energyPattern: EnergyPattern.BALANCED,
      workDays: '1,2,3,4,5',
      autonomyLevel: AutonomyLevel.SUGGEST_ONLY,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const tasks = await prisma.task.findMany({
      where: {
        userId,
        status: { in: [TaskStatus.PENDING, TaskStatus.SCHEDULED] },
      },
      include: {
        course: true,
        goal: { select: { id: true, title: true } },
        prerequisites: { select: { id: true, title: true, status: true } },
        dependents: { select: { id: true, title: true, status: true } },
      },
    });

    const now = new Date();
    const existingBlocks = await prisma.scheduleBlock.findMany({
      where: {
        userId,
        endTime: { gte: now },
      },
      orderBy: { startTime: 'asc' },
    });

    const placedBlocks = existingBlocks
      .filter((b) => b.taskId)
      .map((b) => ({
        taskId: b.taskId!,
        taskTitle: b.title || 'Scheduled Task',
        startTime: b.startTime,
        endTime: b.endTime,
        type: b.type,
        source: b.source,
        score: 3.0,
        reason: b.reason || 'Scheduled block',
      }));

    const placedTaskIds = new Set(placedBlocks.map((b) => b.taskId));
    const unplacedTasks = tasks
      .filter((t) => !placedTaskIds.has(t.id))
      .map((t) => ({
        task: t as any,
        reason: 'Unscheduled pending task',
      }));

    return ConstraintSchedulerEngine.calculateScheduleQuality(
      placedBlocks,
      unplacedTasks,
      existingBlocks,
      preferences as any,
      tasks as any
    );
  }
}

