import { Prisma } from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { BadRequestError, NotFoundError } from '../../core/errors/appError.js';
import {
  CreateAvailabilityInput,
  UpdateAvailabilityInput,
  ListAvailabilityQuery,
} from './availability.validation.js';

export class AvailabilityService {
  public static async listAvailability(userId: string, query?: ListAvailabilityQuery) {
    const where: Prisma.AvailabilityWhereInput = {
      userId,
      ...(query?.dayOfWeek && { dayOfWeek: query.dayOfWeek }),
    };

    return prisma.availability.findMany({
      where,
      orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
    });
  }

  public static async getAvailabilityById(userId: string, id: string) {
    const item = await prisma.availability.findFirst({
      where: { id, userId },
    });

    if (!item) {
      throw new NotFoundError('Availability record not found');
    }

    return item;
  }

  public static async createAvailability(userId: string, input: CreateAvailabilityInput) {
    const startTime = new Date(input.startTime);
    const endTime = new Date(input.endTime);

    if (endTime <= startTime) {
      throw new BadRequestError('endTime must be strictly after startTime');
    }

    return prisma.availability.create({
      data: {
        userId,
        dayOfWeek: input.dayOfWeek,
        startTime,
        endTime,
      },
    });
  }

  public static async updateAvailability(
    userId: string,
    id: string,
    input: UpdateAvailabilityInput
  ) {
    const existing = await this.getAvailabilityById(userId, id);

    const startTime = input.startTime ? new Date(input.startTime) : existing.startTime;
    const endTime = input.endTime ? new Date(input.endTime) : existing.endTime;

    if (endTime <= startTime) {
      throw new BadRequestError('endTime must be strictly after startTime');
    }

    return prisma.availability.update({
      where: { id },
      data: {
        ...(input.dayOfWeek !== undefined && { dayOfWeek: input.dayOfWeek }),
        ...(input.startTime !== undefined && { startTime }),
        ...(input.endTime !== undefined && { endTime }),
      },
    });
  }

  public static async deleteAvailability(userId: string, id: string) {
    await this.getAvailabilityById(userId, id);

    const deleted = await prisma.availability.delete({
      where: { id },
    });

    return {
      message: 'Availability deleted successfully',
      deletedId: deleted.id,
    };
  }
}
