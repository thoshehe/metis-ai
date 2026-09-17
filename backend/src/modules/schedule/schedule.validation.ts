import { z } from 'zod';
import { ScheduleBlockType, ScheduleBlockSource, ScheduleBlockStatus } from '@prisma/client';

export const getScheduleQuerySchema = {
  query: z.object({
    range: z.enum(['today', 'week', 'month']).optional().default('week'),
    startDate: z.string().datetime().optional(),
    includeTasks: z.enum(['true', 'false']).optional().default('true'),
  }),
};

export const createScheduleBlockSchema = {
  body: z.object({
    taskId: z.string().uuid().optional().nullable(),
    title: z.string().optional(),
    startTime: z.string().datetime('startTime must be a valid ISO-8601 datetime string'),
    endTime: z.string().datetime('endTime must be a valid ISO-8601 datetime string'),
    status: z.nativeEnum(ScheduleBlockStatus).optional().default(ScheduleBlockStatus.PLANNED),
    type: z.nativeEnum(ScheduleBlockType).optional().default(ScheduleBlockType.FLEXIBLE),
    source: z.nativeEnum(ScheduleBlockSource).optional().default(ScheduleBlockSource.USER),
    reason: z.string().optional().nullable(),
    isLocked: z.boolean().optional().default(false),
  }).refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'endTime must be after startTime',
    path: ['endTime'],
  }),
};

export const updateScheduleBlockSchema = {
  params: z.object({
    id: z.string().uuid('Invalid schedule block ID format'),
  }),
  body: z.object({
    taskId: z.string().uuid().optional().nullable(),
    title: z.string().optional().nullable(),
    startTime: z.string().datetime().optional(),
    endTime: z.string().datetime().optional(),
    status: z.nativeEnum(ScheduleBlockStatus).optional(),
    type: z.nativeEnum(ScheduleBlockType).optional(),
    source: z.nativeEnum(ScheduleBlockSource).optional(),
    reason: z.string().optional().nullable(),
    isLocked: z.boolean().optional(),
  }).refine(
    (data) => {
      if (data.startTime && data.endTime) {
        return new Date(data.endTime) > new Date(data.startTime);
      }
      return true;
    },
    {
      message: 'endTime must be after startTime',
      path: ['endTime'],
    }
  ),
};

export const blockIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid schedule block ID format'),
  }),
};

export const autoScheduleSchema = {
  body: z.object({
    startDate: z.string().datetime().optional(),
    days: z.number().int().min(1).max(30).optional().default(7),
    taskIds: z.array(z.string().uuid()).optional(),
  }).optional(),
};

export interface GetScheduleQuery {
  range?: 'today' | 'week' | 'month';
  startDate?: string;
  includeTasks?: 'true' | 'false';
}

export type CreateScheduleBlockInput = z.input<typeof createScheduleBlockSchema.body>;
export type UpdateScheduleBlockInput = z.input<typeof updateScheduleBlockSchema.body>;
export type AutoScheduleInput = z.infer<NonNullable<typeof autoScheduleSchema.body>>;
