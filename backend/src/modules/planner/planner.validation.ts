import { z } from 'zod';
import { ReplanTrigger } from '@prisma/client';

export const generatePlanSchema = {
  body: z
    .object({
      startDate: z.string().datetime({ message: 'startDate must be a valid ISO-8601 datetime' }),
      endDate: z.string().datetime({ message: 'endDate must be a valid ISO-8601 datetime' }),
      bufferMinutes: z.number().int().min(0).max(60).optional().default(10),
      taskIds: z.array(z.string().uuid()).optional(),
      useReflectionProfile: z.boolean().optional(),
      durationAdjustmentFactor: z.number().min(0.5).max(3.0).optional(),
    })
    .refine((data) => new Date(data.endDate) > new Date(data.startDate), {
      message: 'endDate must be strictly after startDate',
      path: ['endDate'],
    }),
};

export const replanScheduleSchema = {
  body: z
    .object({
      trigger: z.nativeEnum(ReplanTrigger, {
        errorMap: () => ({ message: 'Invalid replan trigger enum' }),
      }),
      startDate: z.string().datetime().optional(),
      endDate: z.string().datetime().optional(),
      taskId: z.string().uuid().optional(),
      scheduleBlockId: z.string().uuid().optional(),
      reason: z.string().optional(),
      calendarEvent: z
        .object({
          title: z.string().min(1),
          description: z.string().optional(),
          startTime: z.string().datetime(),
          endTime: z.string().datetime(),
        })
        .optional(),
      actualDurationMinutes: z.number().int().min(1).optional(),
      bufferMinutes: z.number().int().min(0).max(60).optional(),
    })
    .refine(
      (data) => {
        if (data.startDate && data.endDate) {
          return new Date(data.endDate) > new Date(data.startDate);
        }
        return true;
      },
      {
        message: 'endDate must be strictly after startDate',
        path: ['endDate'],
      }
    ),
};

export const replanIdParamSchema = {
  params: z.object({
    id: z.string().uuid({ message: 'Invalid replan event ID format' }),
  }),
};

export type GeneratePlanInput = z.input<typeof generatePlanSchema.body>;
export type ReplanScheduleBodyInput = z.infer<typeof replanScheduleSchema.body>;
