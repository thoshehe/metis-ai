import { prisma } from '../../core/database/prisma.js';
import { NotFoundError } from '../../core/errors/appError.js';
import { CreateCourseInput, UpdateCourseInput } from './courses.validation.js';

export class CoursesService {
  public static async listCourses(userId: string) {
    return prisma.course.findMany({
      where: { userId },
      include: {
        _count: {
          select: {
            goals: true,
            tasks: true,
          },
        },
      },
      orderBy: [{ examDate: 'asc' }, { createdAt: 'asc' }],
    });
  }

  public static async getCourseById(userId: string, courseId: string) {
    const course = await prisma.course.findFirst({
      where: { id: courseId, userId },
      include: {
        goals: true,
        tasks: {
          orderBy: { dueDate: 'asc' },
        },
      },
    });

    if (!course) {
      throw new NotFoundError('Course not found');
    }

    return course;
  }

  public static async createCourse(userId: string, input: CreateCourseInput) {
    const course = await prisma.course.create({
      data: {
        userId,
        name: input.name.trim(),
        description: input.description?.trim() || null,
        code: input.code?.trim() || null,
        credits: input.credits ?? 3.0,
        examDate: input.examDate ? new Date(input.examDate) : null,
        color: input.color || '#6366f1',
      },
    });

    return course;
  }

  public static async updateCourse(userId: string, courseId: string, input: UpdateCourseInput) {
    await this.getCourseById(userId, courseId);

    const updated = await prisma.course.update({
      where: { id: courseId },
      data: {
        ...(input.name !== undefined && { name: input.name.trim() }),
        ...(input.description !== undefined && {
          description: input.description ? input.description.trim() : null,
        }),
        ...(input.code !== undefined && { code: input.code ? input.code.trim() : null }),
        ...(input.credits !== undefined && { credits: input.credits }),
        ...(input.examDate !== undefined && {
          examDate: input.examDate ? new Date(input.examDate) : null,
        }),
        ...(input.color !== undefined && { color: input.color }),
      },
    });

    return updated;
  }

  public static async deleteCourse(userId: string, courseId: string) {
    await this.getCourseById(userId, courseId);

    const deleted = await prisma.course.delete({
      where: { id: courseId },
    });

    return {
      message: 'Course deleted successfully. Associated goals and tasks have been preserved.',
      deletedCourseId: deleted.id,
    };
  }
}
