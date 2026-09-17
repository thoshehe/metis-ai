import {
  ScheduleBlockType,
  ScheduleBlockSource,
  ScheduleBlockStatus,
  TaskStatus,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { BadRequestError, NotFoundError } from '../../core/errors/appError.js';
import { getDateRangeBounds, DateRangeType } from '../../core/utils/date.js';
import { ConstraintSchedulerEngine } from '../../engines/scheduler/scheduler.engine.js';
import {
  GetScheduleQuery,
  CreateScheduleBlockInput,
  UpdateScheduleBlockInput,
  AutoScheduleInput,
} from './schedule.validation.js';

export class ScheduleService {
  public static async getSchedule(userId: string, query: GetScheduleQuery) {
    const range = (query.range || 'week') as DateRangeType;
    const refDate = query.startDate ? new Date(query.startDate) : new Date();
    const bounds = getDateRangeBounds(range, refDate);

    const blocks = await prisma.scheduleBlock.findMany({
      where: {
        userId,
        startTime: { gte: bounds.start },
        endTime: { lte: bounds.end },
      },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            priority: true,
            status: true,
            taskType: true,
            estimatedDurationMinutes: true,
            actualDurationMinutes: true,
            course: {
              select: { id: true, name: true, code: true, color: true, examDate: true },
            },
            goal: {
              select: { id: true, title: true },
            },
          },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    return {
      range,
      bounds,
      totalBlocks: blocks.length,
      blocks,
    };
  }

  public static async getBlockById(userId: string, blockId: string) {
    const block = await prisma.scheduleBlock.findFirst({
      where: { id: blockId, userId },
      include: {
        task: {
          include: {
            course: true,
            goal: true,
          },
        },
      },
    });

    if (!block) {
      throw new NotFoundError('Schedule block not found');
    }

    return block;
  }

  public static async createBlock(userId: string, input: CreateScheduleBlockInput) {
    const startTime = new Date(input.startTime);
    const endTime = new Date(input.endTime);

    if (endTime <= startTime) {
      throw new BadRequestError('endTime must be strictly after startTime');
    }

    if (input.taskId) {
      const task = await prisma.task.findFirst({
        where: { id: input.taskId, userId },
      });
      if (!task) {
        throw new NotFoundError('Associated task not found');
      }
    }

    const block = await prisma.scheduleBlock.create({
      data: {
        userId,
        taskId: input.taskId,
        title: input.title,
        startTime,
        endTime,
        status: input.status || ScheduleBlockStatus.PLANNED,
        type: input.type || ScheduleBlockType.FLEXIBLE,
        source: input.source || ScheduleBlockSource.USER,
        reason: input.reason || null,
        isLocked: input.isLocked || false,
      },
      include: {
        task: {
          include: {
            course: true,
          },
        },
      },
    });

    if (input.taskId) {
      // Mark task as SCHEDULED
      await prisma.task.update({
        where: { id: input.taskId },
        data: { status: TaskStatus.SCHEDULED },
      });
    }

    return block;
  }

  public static async updateBlock(
    userId: string,
    blockId: string,
    input: UpdateScheduleBlockInput
  ) {
    const existing = await prisma.scheduleBlock.findFirst({
      where: { id: blockId, userId },
    });

    if (!existing) {
      throw new NotFoundError('Schedule block not found');
    }

    if (input.taskId) {
      const task = await prisma.task.findFirst({
        where: { id: input.taskId, userId },
      });
      if (!task) {
        throw new NotFoundError('Associated task not found');
      }
    }

    const startTime = input.startTime ? new Date(input.startTime) : existing.startTime;
    const endTime = input.endTime ? new Date(input.endTime) : existing.endTime;

    if (endTime <= startTime) {
      throw new BadRequestError('endTime must be strictly after startTime');
    }

    const updated = await prisma.scheduleBlock.update({
      where: { id: blockId },
      data: {
        ...(input.taskId !== undefined && { taskId: input.taskId }),
        ...(input.title !== undefined && { title: input.title }),
        ...(input.startTime !== undefined && { startTime }),
        ...(input.endTime !== undefined && { endTime }),
        ...(input.status !== undefined && { status: input.status }),
        ...(input.type !== undefined && { type: input.type }),
        ...(input.source !== undefined && { source: input.source }),
        ...(input.reason !== undefined && { reason: input.reason }),
        ...(input.isLocked !== undefined && { isLocked: input.isLocked }),
      },
      include: {
        task: {
          include: {
            course: true,
          },
        },
      },
    });

    return updated;
  }

  public static async deleteBlock(userId: string, blockId: string) {
    const existing = await prisma.scheduleBlock.findFirst({
      where: { id: blockId, userId },
    });

    if (!existing) {
      throw new NotFoundError('Schedule block not found');
    }

    await prisma.scheduleBlock.delete({
      where: { id: blockId },
    });

    // If block was linked to a task, check if any other schedule blocks exist for it
    if (existing.taskId) {
      const remainingBlocksCount = await prisma.scheduleBlock.count({
        where: { taskId: existing.taskId },
      });
      if (remainingBlocksCount === 0) {
        await prisma.task.update({
          where: { id: existing.taskId },
          data: { status: TaskStatus.PENDING },
        });
      }
    }

    return {
      message: 'Schedule block deleted successfully',
      deletedBlockId: blockId,
    };
  }

  public static async runAutoSchedule(userId: string, input?: AutoScheduleInput) {
    const preferences = await prisma.userPreferences.findUnique({
      where: { userId },
    });

    if (!preferences) {
      throw new NotFoundError('User preferences not found');
    }

    const startDate = input?.startDate ? new Date(input.startDate) : new Date();
    const days = input?.days || 7;

    const endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + days);

    // Fetch tasks to schedule with course & goal relations
    const taskWhere: Prisma.TaskWhereInput = {
      userId,
      status: { in: [TaskStatus.PENDING, TaskStatus.SCHEDULED] },
      ...(input?.taskIds && input.taskIds.length > 0 && { id: { in: input.taskIds } }),
    };

    const [tasks, existingBlocks] = await Promise.all([
      prisma.task.findMany({
        where: taskWhere,
        include: {
          course: true,
          goal: { select: { id: true, title: true } },
        },
      }),
      prisma.scheduleBlock.findMany({
        where: {
          userId,
          startTime: { gte: startDate },
          endTime: { lte: endDate },
        },
      }),
    ]);

    const calculation = ConstraintSchedulerEngine.calculateSchedule({
      tasks,
      existingBlocks,
      preferences,
      startDate,
      daysToSchedule: days,
    });

    // Create the placed blocks in database with rich reasons
    const createdBlocks = await prisma.$transaction(
      calculation.placedBlocks.map((placement) =>
        prisma.scheduleBlock.create({
          data: {
            userId,
            taskId: placement.taskId,
            title: placement.taskTitle,
            startTime: placement.startTime,
            endTime: placement.endTime,
            type: placement.type,
            source: placement.source,
            reason: placement.reason,
          },
          include: {
            task: {
              include: {
                course: true,
              },
            },
          },
        })
      )
    );

    // Update tasks to SCHEDULED
    if (calculation.placedBlocks.length > 0) {
      const placedTaskIds = calculation.placedBlocks.map((p) => p.taskId);
      await prisma.task.updateMany({
        where: { id: { in: placedTaskIds } },
        data: { status: TaskStatus.SCHEDULED },
      });
    }

    return {
      summary: calculation.explanation,
      createdBlocksCount: createdBlocks.length,
      unplacedCount: calculation.unplacedTasks.length,
      createdBlocks,
      unplacedTasks: calculation.unplacedTasks,
    };
  }
}
