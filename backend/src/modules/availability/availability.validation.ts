import { z } from 'zod';
import { DayOfWeek } from '@prisma/client';

export const createAvailabilitySchema = {
  body: z.object({
    dayOfWeek: z.nativeEnum(DayOfWeek),
    startTime: z.string().datetime({ message: 'startTime must be a valid ISO datetime' }),
    endTime: z.string().datetime({ message: 'endTime must be a valid ISO datetime' }),
  }).refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'endTime must be strictly after startTime',
    path: ['endTime'],
  }),
};

export const updateAvailabilitySchema = {
  params: z.object({
    id: z.string().uuid('Invalid availability ID format'),
  }),
  body: z.object({
    dayOfWeek: z.nativeEnum(DayOfWeek).optional(),
    startTime: z.string().datetime({ message: 'startTime must be a valid ISO datetime' }).optional(),
    endTime: z.string().datetime({ message: 'endTime must be a valid ISO datetime' }).optional(),
  }).refine(
    (data) => {
      if (data.startTime && data.endTime) {
        return new Date(data.endTime) > new Date(data.startTime);
      }
      return true;
    },
    {
      message: 'endTime must be strictly after startTime',
      path: ['endTime'],
    }
  ),
};

export const availabilityIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid availability ID format'),
  }),
};

export const listAvailabilitySchema = {
  query: z.object({
    dayOfWeek: z.nativeEnum(DayOfWeek).optional(),
  }),
};

export type CreateAvailabilityInput = z.infer<typeof createAvailabilitySchema.body>;
export type UpdateAvailabilityInput = z.infer<typeof updateAvailabilitySchema.body>;
export type ListAvailabilityQuery = z.infer<typeof listAvailabilitySchema.query>;
