import { z } from 'zod';

export const createCourseSchema = {
  body: z.object({
    name: z.string().min(1, 'Course name is required'),
    description: z.string().optional().nullable(),
    code: z.string().optional().nullable(),
    credits: z.number().min(0).max(20).optional().default(3.0),
    examDate: z.string().datetime().optional().nullable(),
    color: z.string().optional(),
  }),
};

export const updateCourseSchema = {
  params: z.object({
    id: z.string().uuid('Invalid course ID format'),
  }),
  body: z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional().nullable(),
    code: z.string().optional().nullable(),
    credits: z.number().min(0).max(20).optional(),
    examDate: z.string().datetime().optional().nullable(),
    color: z.string().optional(),
  }),
};

export const courseIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid course ID format'),
  }),
};

export type CreateCourseInput = z.infer<typeof createCourseSchema.body>;
export type UpdateCourseInput = z.infer<typeof updateCourseSchema.body>;
