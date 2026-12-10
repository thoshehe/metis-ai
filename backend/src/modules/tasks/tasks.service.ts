import {
  TaskPriority,
  TaskStatus,
  TaskType,
  TaskCategory,
  PreferredTime,
  TaskDifficulty,
  ReplanTrigger,
  ReplanUserAction,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { BadRequestError, NotFoundError } from '../../core/errors/appError.js';
import {
  ListTasksQuery,
  CreateTaskInput,
  UpdateTaskInput,
  CompleteTaskInput,
  SkipTaskInput,
} from './tasks.validation.js';

export class TasksService {
  public static async listTasks(userId: string, query: ListTasksQuery) {
    const page = query.page || 1;
    const limit = query.limit || 20;
    const skip = (page - 1) * limit;

    const where: Prisma.TaskWhereInput = {
      userId,
      ...(query.status && { status: query.status }),
      ...(query.priority && { priority: query.priority }),
      ...(query.taskType && { taskType: query.taskType }),
      ...(query.category && { category: query.category }),
      ...(query.preferredTime && { preferredTime: query.preferredTime }),
      ...(query.difficulty && { difficulty: query.difficulty }),
      ...(query.goalId && { goalId: query.goalId }),
      ...(query.courseId && { courseId: query.courseId }),
      ...(query.search && {
        OR: [
          { title: { contains: query.search, mode: 'insensitive' } },
          { description: { contains: query.search, mode: 'insensitive' } },
        ],
      }),
      ...((query.dueDateFrom || query.dueDateTo) && {
        dueDate: {
          ...(query.dueDateFrom && { gte: new Date(query.dueDateFrom) }),
          ...(query.dueDateTo && { lte: new Date(query.dueDateTo) }),
        },
      }),
    };

    const [tasks, total] = await Promise.all([
      prisma.task.findMany({
        where,
        include: {
          course: {
            select: { id: true, name: true, code: true, color: true, examDate: true },
          },
          goal: {
            select: { id: true, title: true, status: true },
          },
          prerequisites: {
            select: { id: true, title: true, status: true, priority: true },
          },
          dependents: {
            select: { id: true, title: true, status: true, priority: true },
          },
          scheduleBlocks: {
            orderBy: { startTime: 'asc' },
          },
        },
        orderBy: [{ dueDate: 'asc' }, { priority: 'desc' }, { createdAt: 'desc' }],
        skip,
        take: limit,
      }),
      prisma.task.count({ where }),
    ]);

    return {
      tasks,
      meta: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  public static async getTaskById(userId: string, taskId: string) {
    const task = await prisma.task.findFirst({
      where: { id: taskId, userId },
      include: {
        course: true,
        goal: true,
        prerequisites: {
          select: { id: true, title: true, status: true, priority: true },
        },
        dependents: {
          select: { id: true, title: true, status: true, priority: true },
        },
        scheduleBlocks: {
          orderBy: { startTime: 'asc' },
        },
      },
    });

    if (!task) {
      throw new NotFoundError('Task not found');
    }

    return task;
  }

  public static async createTask(userId: string, input: CreateTaskInput) {
    if (input.goalId) {
      const goal = await prisma.goal.findFirst({
        where: { id: input.goalId, userId },
      });
      if (!goal) {
        throw new NotFoundError('Associated goal not found');
      }
    }

    if (input.courseId) {
      const course = await prisma.course.findFirst({
        where: { id: input.courseId, userId },
      });
      if (!course) {
        throw new NotFoundError('Associated course not found');
      }
    }

    // Validate prerequisite tasks if specified
    if (input.prerequisiteIds && input.prerequisiteIds.length > 0) {
      const prerequisites = await prisma.task.findMany({
        where: {
          id: { in: input.prerequisiteIds },
          userId,
        },
      });

      if (prerequisites.length !== input.prerequisiteIds.length) {
        throw new NotFoundError('One or more prerequisite tasks do not exist or belong to another user');
      }
    }

    const duration = input.estimatedDuration || input.estimatedDurationMinutes || 30;
    const deadlineDate = input.deadline ? new Date(input.deadline) : (input.dueDate ? new Date(input.dueDate) : null);
    const dueDateDate = input.dueDate ? new Date(input.dueDate) : deadlineDate;

    const task = await prisma.task.create({
      data: {
        userId,
        goalId: input.goalId || null,
        courseId: input.courseId || null,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        category: input.category || TaskCategory.OTHER,
        taskType: input.taskType || TaskType.STUDY,
        estimatedDuration: duration,
        estimatedDurationMinutes: duration,
        actualDurationMinutes: input.actualDurationMinutes || null,
        priority: input.priority || TaskPriority.MEDIUM,
        status: input.status || TaskStatus.PENDING,
        deadline: deadlineDate,
        dueDate: dueDateDate,
        preferredTime: input.preferredTime || PreferredTime.ANY,
        difficulty: input.difficulty || TaskDifficulty.MEDIUM,
        ...(input.prerequisiteIds && input.prerequisiteIds.length > 0 && {
          prerequisites: {
            connect: input.prerequisiteIds.map((id) => ({ id })),
          },
        }),
      },
      include: {
        course: {
          select: { id: true, name: true, code: true, color: true },
        },
        goal: {
          select: { id: true, title: true },
        },
        prerequisites: {
          select: { id: true, title: true, status: true, priority: true },
        },
        dependents: {
          select: { id: true, title: true, status: true, priority: true },
        },
      },
    });

    return task;
  }

  public static async updateTask(userId: string, taskId: string, input: UpdateTaskInput) {
    await this.getTaskById(userId, taskId);

    if (input.goalId) {
      const goal = await prisma.goal.findFirst({
        where: { id: input.goalId, userId },
      });
      if (!goal) {
        throw new NotFoundError('Associated goal not found');
      }
    }

    if (input.courseId) {
      const course = await prisma.course.findFirst({
        where: { id: input.courseId, userId },
      });
      if (!course) {
        throw new NotFoundError('Associated course not found');
      }
    }

    // Validate prerequisite tasks
    if (input.prerequisiteIds !== undefined) {
      if (input.prerequisiteIds.includes(taskId)) {
        throw new BadRequestError('A task cannot depend on itself');
      }

      if (input.prerequisiteIds.length > 0) {
        const prerequisites = await prisma.task.findMany({
          where: {
            id: { in: input.prerequisiteIds },
            userId,
          },
        });

        if (prerequisites.length !== input.prerequisiteIds.length) {
          throw new NotFoundError('One or more prerequisite tasks do not exist or belong to another user');
        }
      }
    }

    const duration = input.estimatedDuration || input.estimatedDurationMinutes;
    const deadlineDate = input.deadline !== undefined
      ? (input.deadline ? new Date(input.deadline) : null)
      : (input.dueDate !== undefined ? (input.dueDate ? new Date(input.dueDate) : null) : undefined);
    const dueDateDate = input.dueDate !== undefined
      ? (input.dueDate ? new Date(input.dueDate) : null)
      : (input.deadline !== undefined ? (input.deadline ? new Date(input.deadline) : null) : undefined);

    const updated = await prisma.task.update({
      where: { id: taskId },
      data: {
        ...(input.goalId !== undefined && { goalId: input.goalId || null }),
        ...(input.courseId !== undefined && { courseId: input.courseId || null }),
        ...(input.title !== undefined && { title: input.title.trim() }),
        ...(input.description !== undefined && {
          description: input.description ? input.description.trim() : null,
        }),
        ...(input.category !== undefined && { category: input.category }),
        ...(input.taskType !== undefined && { taskType: input.taskType }),
        ...(duration !== undefined && {
          estimatedDuration: duration,
          estimatedDurationMinutes: duration,
        }),
        ...(input.actualDurationMinutes !== undefined && {
          actualDurationMinutes: input.actualDurationMinutes,
        }),
        ...(input.priority !== undefined && { priority: input.priority }),
        ...(input.status !== undefined && { status: input.status }),
        ...(deadlineDate !== undefined && { deadline: deadlineDate }),
        ...(dueDateDate !== undefined && { dueDate: dueDateDate }),
        ...(input.preferredTime !== undefined && { preferredTime: input.preferredTime }),
        ...(input.difficulty !== undefined && { difficulty: input.difficulty }),
        ...(input.prerequisiteIds !== undefined && {
          prerequisites: {
            set: input.prerequisiteIds.map((id) => ({ id })),
          },
        }),
      },
      include: {
        course: true,
        goal: true,
        prerequisites: {
          select: { id: true, title: true, status: true, priority: true },
        },
        dependents: {
          select: { id: true, title: true, status: true, priority: true },
        },
        scheduleBlocks: true,
      },
    });

    return updated;
  }

  public static async deleteTask(userId: string, taskId: string) {
    await this.getTaskById(userId, taskId);

    const deleted = await prisma.task.delete({
      where: { id: taskId },
    });

    return {
      message: 'Task deleted successfully',
      deletedTaskId: deleted.id,
    };
  }

  public static async completeTask(userId: string, taskId: string, input?: CompleteTaskInput) {
    return prisma.$transaction(async tx => {
      await tx.$queryRaw`SELECT id FROM "Task" WHERE id = ${taskId} AND "userId" = ${userId} FOR UPDATE`;
      const task = await tx.task.findFirstOrThrow({where:{id:taskId,userId}});
      const where = {taskId,userId};
      const block = input?.scheduleBlockId ? await tx.scheduleBlock.findFirstOrThrow({where:{...where,id:input.scheduleBlockId}}) : null;
      if (task.status === 'COMPLETED' || block?.status === 'COMPLETED') return {task, message:'Already completed'};
      if (block && block.status !== 'PLANNED') throw new BadRequestError('Only planned sessions can be completed');
      const previous = await tx.scheduleBlock.count({where:{...where,status:'COMPLETED'}});
      await tx.scheduleBlock.updateMany({where:{...where,status:'PLANNED',...(block && {id:block.id})},data:{status:'COMPLETED'}});
      const remaining = await tx.scheduleBlock.count({where:{...where,status:'PLANNED'}});
      const measured = input?.actualDurationMinutes;
      const actual = measured == null || (block && previous && task.actualDurationMinutes == null) ? null :
        (block ? task.actualDurationMinutes ?? 0 : 0) + measured;
      const updated = await tx.task.update({where:{id:taskId},data:{actualDurationMinutes:actual,
        ...(remaining === 0 && {status:'COMPLETED',completedAt:new Date()})}});
      return {task:updated,message:'Completion recorded'};
    });
  }

  public static async skipTask(userId: string, taskId: string, input?: SkipTaskInput) {
    return prisma.$transaction(async tx => {
      const changed = await tx.task.updateMany({where:{id:taskId,userId,status:{in:['PENDING','SCHEDULED']}},data:{status:'SKIPPED'}});
      const task = await tx.task.findFirstOrThrow({where:{id:taskId,userId}});
      const replanEvent = changed.count && input?.reschedule !== false ? await tx.replanEvent.create({
        data:{userId,triggeredBy:ReplanTrigger.MISSED_TASK,affectedTaskIds:[taskId],
          reason:input?.reason || 'Study task skipped',userAction:ReplanUserAction.PENDING}
      }) : null;
      return {task,replanEvent,message:'Skip recorded'};
    });
  }
}
