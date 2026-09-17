import { z } from 'zod';
import { ReflectionPeriod } from '@prisma/client';

export const getDailyReflectionSchema = {
  query: z.object({
    date: z.string().optional(),
  }),
};

export const getWeeklyReflectionSchema = {
  query: z
    .object({
      startDate: z.string().optional(),
      endDate: z.string().optional(),
    })
    .refine(
      (data) => {
        if (data.startDate && data.endDate) {
          return new Date(data.endDate).getTime() >= new Date(data.startDate).getTime();
        }
        return true;
      },
      {
        message: 'endDate must be on or after startDate',
        path: ['endDate'],
      }
    ),
};

export const getInsightsSchema = {
  query: z.object({
    range: z.enum(['week', 'month']).optional().default('week'),
  }),
};

export const getReflectionMetricsSchema = {
  query: z.object({
    range: z.enum(['week', 'month']).optional().default('week'),
    periodType: z.nativeEnum(ReflectionPeriod).optional(),
    startDate: z.string().datetime().optional(),
  }),
};

export const computeMetricsSchema = {
  body: z
    .object({
      date: z.string().datetime().optional(),
      periodType: z.nativeEnum(ReflectionPeriod).optional().default(ReflectionPeriod.DAILY),
    })
    .optional(),
};

export type GetDailyReflectionQuery = z.infer<typeof getDailyReflectionSchema.query>;
export type GetWeeklyReflectionQuery = z.infer<typeof getWeeklyReflectionSchema.query>;
export type GetInsightsQuery = z.infer<typeof getInsightsSchema.query>;
export type GetReflectionMetricsQuery = z.infer<typeof getReflectionMetricsSchema.query>;
export type ComputeMetricsInput = z.infer<NonNullable<typeof computeMetricsSchema.body>>;
