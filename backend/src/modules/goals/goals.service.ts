import { TaskPriority, TaskStatus, TaskType } from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { NotFoundError } from '../../core/errors/appError.js';
import { GoalDecompositionService } from '../../engines/ai/goalDecomposition.service.js';
import { CreateGoalInput, UpdateGoalInput } from './goals.validation.js';

export class GoalsService {
  public static async listGoals(userId: string, status?: string) {
    return prisma.goal.findMany({
      where: {
        userId,
        ...(status && { status: status as any }),
      },
      include: {
        course: {
          select: { id: true, name: true, code: true, color: true, examDate: true },
        },
        _count: {
          select: { tasks: true },
        },
        tasks: {
          select: {
            id: true,
            title: true,
            status: true,
            priority: true,
            taskType: true,
            estimatedDurationMinutes: true,
            dueDate: true,
          },
          orderBy: { createdAt: 'asc' },
        },
      },
      orderBy: { createdAt: 'desc' },
    });
  }

  public static async getGoalById(userId: string, goalId: string) {
    const goal = await prisma.goal.findFirst({
      where: { id: goalId, userId },
      include: {
        course: true,
        tasks: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!goal) {
      throw new NotFoundError('Goal not found');
    }

    return goal;
  }

  private static async verifyCourse(userId: string, courseId?: string | null) {
    if (courseId && !await prisma.course.findFirst({ where: { id: courseId, userId }, select: { id: true } })) {
      throw new NotFoundError('Course not found');
    }
  }

  public static async createGoal(userId: string, input: CreateGoalInput) {
    await this.verifyCourse(userId, input.courseId);
    const goal = await prisma.goal.create({
      data: {
        userId,
        courseId: input.courseId || null,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        targetDate: input.targetDate ? new Date(input.targetDate) : null,
      },
      include: {
        course: true,
      },
    });

    // If user requested automatic decomposition upon goal creation
    if (input.autoDecompose) {
      const decomposition = await this.decomposeGoal(userId, goal.id, true);
      return {
        goal,
        decomposition,
      };
    }

    return { goal };
  }

  public static async updateGoal(userId: string, goalId: string, input: UpdateGoalInput) {
    await this.getGoalById(userId, goalId);

    await this.verifyCourse(userId, input.courseId);
    const updated = await prisma.goal.update({
      where: { id: goalId },
      data: {
        ...(input.title !== undefined && { title: input.title.trim() }),
        ...(input.description !== undefined && { description: input.description ? input.description.trim() : null }),
        ...(input.courseId !== undefined && { courseId: input.courseId || null }),
        ...(input.targetDate !== undefined && {
          targetDate: input.targetDate ? new Date(input.targetDate) : null,
        }),
        ...(input.status !== undefined && { status: input.status }),
      },
      include: {
        course: true,
        tasks: true,
      },
    });

    return updated;
  }

  public static async deleteGoal(userId: string, goalId: string) {
    await this.getGoalById(userId, goalId);

    const deleted = await prisma.goal.delete({
      where: { id: goalId },
    });

    return {
      message: 'Goal deleted successfully. Associated tasks have been preserved as standalone tasks.',
      deletedGoalId: deleted.id,
    };
  }

  public static async getGoalTasks(userId: string, goalId: string) {
    await this.getGoalById(userId, goalId);

    return prisma.task.findMany({
      where: { goalId, userId },
      include: {
        course: true,
        scheduleBlocks: {
          orderBy: { startTime: 'asc' },
        },
      },
      orderBy: [{ priority: 'desc' }, { createdAt: 'asc' }],
    });
  }

  public static async decomposeGoal(
    userId: string,
    goalId: string,
    autoCreateTasks = true
  ) {
    const goal = await this.getGoalById(userId, goalId);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true },
    });

    const decompositionResult = await GoalDecompositionService.decomposeGoal({
      goalTitle: goal.title,
      goalDescription: goal.description || undefined,
      targetDate: goal.targetDate,
      userContext: {
        userName: user?.name,
        timezone: user?.timezone,
        energyPattern: user?.preferences?.energyPattern,
        workHours: `${user?.preferences?.workHoursStart || '09:00'} - ${user?.preferences?.workHoursEnd || '17:30'}`,
        courseName: goal.course?.name,
        courseExamDate: goal.course?.examDate,
      },
    });

    let createdTasks: any[] = [];

    if (autoCreateTasks && decompositionResult.tasks.length > 0) {
      const now = new Date();
      createdTasks = await prisma.$transaction(
        decompositionResult.tasks.map((taskDraft) => {
          let calculatedDueDate: Date | null = null;
          if (taskDraft.suggestedDayOffset !== undefined) {
            calculatedDueDate = new Date(now);
            calculatedDueDate.setDate(calculatedDueDate.getDate() + taskDraft.suggestedDayOffset);
            calculatedDueDate.setHours(18, 0, 0, 0);

            // Brick 12: Strict deadline constraint: Subtask due date must NEVER exceed goal targetDate
            if (goal.targetDate && calculatedDueDate > goal.targetDate) {
              calculatedDueDate = new Date(goal.targetDate);
            }
          } else if (goal.targetDate) {
            calculatedDueDate = new Date(goal.targetDate);
          }

          return prisma.task.create({
            data: {
              userId,
              goalId: goal.id,
              courseId: goal.courseId || null,
              title: taskDraft.title,
              description: taskDraft.description,
              taskType: taskDraft.taskType || TaskType.STUDY,
              estimatedDurationMinutes: taskDraft.estimatedDurationMinutes,
              priority: taskDraft.priority,
              status: TaskStatus.PENDING,
              dueDate: calculatedDueDate,
            },
          });
        })
      );
    }

    return {
      summary: decompositionResult.summary,
      estimatedTotalHours: decompositionResult.estimatedTotalHours,
      recommendedPace: decompositionResult.recommendedPace,
      drafts: decompositionResult.tasks,
      createdTasks,
    };
  }
}
