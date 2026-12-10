import {
  ScheduleBlockType,
  ScheduleBlockSource,
  ScheduleBlockStatus,
  TaskStatus,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { BadRequestError, NotFoundError } from '../../core/errors/appError.js';
import { getDateRangeBounds, getIsoDateInTimezone, DateRangeType } from '../../core/utils/date.js';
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
    const { timezone } = await prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { timezone: true } });
    const bounds = getDateRangeBounds(range, refDate, timezone);

    const blocks = await prisma.scheduleBlock.findMany({
      where: {
        userId,
        startTime: { lte: bounds.end },
        endTime: { gt: bounds.start },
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

    const days = [];
    for (let cursor = bounds.start; cursor <= bounds.end;) {
      const day = getDateRangeBounds('today', cursor, timezone);
      const next = new Date(day.end.getTime() + 1);
      const items = blocks.filter(block => block.startTime < next && block.endTime > cursor);
      const minutes = (block: typeof blocks[number]) =>
        (Math.min(+next, +block.endTime) - Math.max(+cursor, +block.startTime)) / 60000;
      const total = items.reduce((sum, block) => sum + minutes(block), 0);
      const focus = items.filter(block => block.type === 'FLEXIBLE').reduce((sum, block) => sum + minutes(block), 0);
      days.push({ date: getIsoDateInTimezone(cursor, timezone), blocks: items, totalPlannedMinutes: total, focusMinutes: focus, fixedMinutes: total - focus });
      cursor = next;
    }
    return {
      range,
      days,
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
    const start = new Date(input?.startDate ?? Date.now());
    const end = new Date(+start + (input?.days ?? 7) * 86400000);
    const { PlannerService } = await import('../planner/planner.service.js');
    const plan = await PlannerService.generatePlan(userId, {
      startDate:start.toISOString(), endDate:end.toISOString(), taskIds:input?.taskIds,
    });
    const unplaced = plan.unscheduledTasks;
    const tasks = await prisma.task.findMany({where:{userId,id:{in:unplaced.map(t=>t.taskId)}}});
    return {
      createdBlocks:plan.createdBlocks, createdBlocksCount:plan.createdBlocks.length,
      unplacedCount:unplaced.length, unscheduledTasks:unplaced,
      unplacedTasks:unplaced.map(t=>({task:tasks.find(task=>task.id===t.taskId),reason:t.details})),
      summary:`Placed ${plan.createdBlocks.length} blocks; ${unplaced.length} tasks have unplaced work.`,
    };
  }
}
