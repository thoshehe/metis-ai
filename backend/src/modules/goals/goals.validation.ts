import { z } from 'zod';
import { GoalStatus } from '@prisma/client';

export const createGoalSchema = {
  body: z.object({
    title: z.string().min(1, 'Goal title is required'),
    description: z.string().optional(),
    courseId: z.string().uuid().optional().nullable(),
    targetDate: z.string().datetime().optional().nullable(),
    autoDecompose: z.boolean().optional().default(false),
  }),
};

export const updateGoalSchema = {
  params: z.object({
    id: z.string().uuid('Invalid goal ID format'),
  }),
  body: z.object({
    title: z.string().min(1, 'Goal title cannot be empty').optional(),
    description: z.string().optional().nullable(),
    courseId: z.string().uuid().optional().nullable(),
    targetDate: z.string().datetime().optional().nullable(),
    status: z.nativeEnum(GoalStatus).optional(),
  }),
};

export const goalIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid goal ID format'),
  }),
};

export const decomposeGoalSchema = {
  params: z.object({
    id: z.string().uuid('Invalid goal ID format'),
  }),
  body: z.object({
    autoCreateTasks: z.boolean().optional().default(true),
  }).optional(),
};

export const planGoalSchema = {
  params: z.object({
    id: z.string().uuid('Invalid goal ID format'),
  }),
  body: z.object({
    confirm: z.boolean().optional().default(false),
  }).optional(),
};

export type CreateGoalInput = z.infer<typeof createGoalSchema.body>;
export type UpdateGoalInput = z.infer<typeof updateGoalSchema.body>;
export type DecomposeGoalInput = z.infer<NonNullable<typeof decomposeGoalSchema.body>>;
export type PlanGoalInput = z.infer<NonNullable<typeof planGoalSchema.body>>;

export const reviewedDraftsSchema = {
  params: goalIdParamSchema.params,
  body: z.object({
    confirm: z.boolean().default(false),
    drafts: z.array(z.object({
      title: z.string().trim().min(1),
      estimatedDurationMinutes: z.number().int().min(1).max(14400),
      dependsOnIndices: z.array(z.number().int().min(0)).default([]),
    })).min(1).max(100),
  }),
};
export type ReviewedDrafts = z.infer<typeof reviewedDraftsSchema.body>['drafts'];
