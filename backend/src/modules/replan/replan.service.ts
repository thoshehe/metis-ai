import {
  ReplanTrigger,
  ReplanUserAction,
  TaskStatus,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { BadRequestError, NotFoundError } from '../../core/errors/appError.js';
import { GetReplanFeedQuery, TriggerReplanInput } from './replan.validation.js';
import { ReplanningService } from '../planner/replanning.service.js';

export class ReplanService {
  public static async getFeed(userId: string, query: GetReplanFeedQuery) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.ReplanEventWhereInput = {
      userId,
      ...(query.status && { userAction: query.status }),
      ...(query.triggeredBy && { triggeredBy: query.triggeredBy }),
    };

    const [events, total] = await Promise.all([
      prisma.replanEvent.findMany({
        where,
        include: {
          previousScheduleBlock: {
            include: { task: true },
          },
          newScheduleBlock: {
            include: { task: true },
          },
        },
        orderBy: { createdAt: 'desc' },
        skip,
        take: limit,
      }),
      prisma.replanEvent.count({ where }),
    ]);

    return {
      events,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  public static async acceptReplan(userId: string, replanId: string) {
    const replan = await prisma.replanEvent.findFirst({
      where: { id: replanId, userId },
      include: {
        newScheduleBlock: true,
      },
    });

    if (!replan) {
      throw new NotFoundError('Replan event not found');
    }

    if (replan.userAction === ReplanUserAction.ACCEPTED) {
      return { message: 'Replan event already accepted', replanEvent: replan };
    }

    const updated = await prisma.replanEvent.update({
      where: { id: replanId },
      data: {
        userAction: ReplanUserAction.ACCEPTED,
      },
      include: {
        previousScheduleBlock: true,
        newScheduleBlock: true,
      },
    });

    return {
      message: 'Replan proposal accepted and committed to schedule.',
      replanEvent: updated,
    };
  }

  public static async undoReplan(userId: string, replanId: string) {
    return ReplanningService.undoReplan(userId, replanId);
  }

  public static async triggerReplan(userId: string, input?: TriggerReplanInput) {
    const now = new Date();
    const triggeredBy = input?.triggeredBy || ReplanTrigger.MANUAL;

    // Find overdue pending tasks or tasks specified in request
    let taskIdsToReplan: string[] = input?.affectedTaskIds || [];

    if (taskIdsToReplan.length === 0) {
      const overdueTasks = await prisma.task.findMany({
        where: {
          userId,
          status: { in: [TaskStatus.PENDING, TaskStatus.SCHEDULED] },
          dueDate: { lt: now },
        },
        select: { id: true },
      });
      taskIdsToReplan = overdueTasks.map((t) => t.id);
    }

    const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);

    const reason =
      input?.reason ||
      (taskIdsToReplan.length > 0
        ? `Re-planning triggered for ${taskIdsToReplan.length} delayed/overdue tasks.`
        : 'Automated schedule optimization run based on availability and priorities.');

    // Delegate to the canonical transactional replan function
    const result = await ReplanningService.replanSchedule(userId, {
      trigger: triggeredBy,
      startDate: now,
      endDate: sevenDaysLater,
      taskId: taskIdsToReplan[0],
      reason,
    });

    return {
      replanEvent: result.replanEvent,
      autoScheduleResult: result,
    };
  }
}

