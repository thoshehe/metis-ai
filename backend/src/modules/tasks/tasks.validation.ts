import { z } from 'zod';
import {
  TaskPriority,
  TaskStatus,
  TaskType,
  TaskCategory,
  PreferredTime,
  TaskDifficulty,
} from '@prisma/client';

export const listTasksSchema = {
  query: z.object({
    status: z.nativeEnum(TaskStatus).optional(),
    priority: z.nativeEnum(TaskPriority).optional(),
    taskType: z.nativeEnum(TaskType).optional(),
    category: z.nativeEnum(TaskCategory).optional(),
    preferredTime: z.nativeEnum(PreferredTime).optional(),
    difficulty: z.nativeEnum(TaskDifficulty).optional(),
    goalId: z.string().uuid().optional(),
    courseId: z.string().uuid().optional(),
    dueDateFrom: z.string().datetime().optional(),
    dueDateTo: z.string().datetime().optional(),
    search: z.string().optional(),
    page: z.string().regex(/^\d+$/).transform(Number).optional().default('1'),
    limit: z.string().regex(/^\d+$/).transform(Number).optional().default('20'),
  }),
};

export const createTaskSchema = {
  body: z.object({
    goalId: z.string().uuid().optional().nullable(),
    courseId: z.string().uuid().optional().nullable(),
    title: z.string().min(1, 'Task title is required'),
    description: z.string().optional().nullable(),
    category: z.nativeEnum(TaskCategory).optional().default(TaskCategory.OTHER),
    taskType: z.nativeEnum(TaskType).optional().default(TaskType.STUDY),
    estimatedDuration: z.number().int().min(1, 'estimatedDuration must be > 0').optional(),
    estimatedDurationMinutes: z.number().int().min(1, 'estimatedDurationMinutes must be > 0').optional(),
    actualDurationMinutes: z.number().int().min(0).max(1440).optional().nullable(),
    priority: z.nativeEnum(TaskPriority).optional().default(TaskPriority.MEDIUM),
    status: z.nativeEnum(TaskStatus).optional().default(TaskStatus.PENDING),
    deadline: z.string().datetime({ message: 'deadline must be a valid ISO datetime' }).optional().nullable(),
    dueDate: z.string().datetime({ message: 'dueDate must be a valid ISO datetime' }).optional().nullable(),
    preferredTime: z.nativeEnum(PreferredTime).optional().default(PreferredTime.ANY),
    difficulty: z.nativeEnum(TaskDifficulty).optional().default(TaskDifficulty.MEDIUM),
    prerequisiteIds: z.array(z.string().uuid()).optional().default([]),
    autoSchedule: z.boolean().optional().default(false),
  }),
};

export const updateTaskSchema = {
  params: z.object({
    id: z.string().uuid('Invalid task ID format'),
  }),
  body: z.object({
    goalId: z.string().uuid().optional().nullable(),
    courseId: z.string().uuid().optional().nullable(),
    title: z.string().min(1, 'Task title cannot be empty').optional(),
    description: z.string().optional().nullable(),
    category: z.nativeEnum(TaskCategory).optional(),
    taskType: z.nativeEnum(TaskType).optional(),
    estimatedDuration: z.number().int().min(1, 'estimatedDuration must be > 0').optional(),
    estimatedDurationMinutes: z.number().int().min(1, 'estimatedDurationMinutes must be > 0').optional(),
    actualDurationMinutes: z.number().int().min(0).max(1440).optional().nullable(),
    priority: z.nativeEnum(TaskPriority).optional(),
    status: z.nativeEnum(TaskStatus).optional(),
    deadline: z.string().datetime({ message: 'deadline must be a valid ISO datetime' }).optional().nullable(),
    dueDate: z.string().datetime({ message: 'dueDate must be a valid ISO datetime' }).optional().nullable(),
    preferredTime: z.nativeEnum(PreferredTime).optional(),
    difficulty: z.nativeEnum(TaskDifficulty).optional(),
    prerequisiteIds: z.array(z.string().uuid()).optional(),
  }),
};

export const taskIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid task ID format'),
  }),
};

export const completeTaskSchema = {
  params: z.object({
    id: z.string().uuid('Invalid task ID format'),
  }),
  body: z.object({
    actualDurationMinutes: z.number().int().min(1).max(1440).optional(),
    scheduleBlockId: z.string().uuid().optional(),
    notes: z.string().optional(),
  }).optional(),
};

export const skipTaskSchema = {
  params: z.object({
    id: z.string().uuid('Invalid task ID format'),
  }),
  body: z.object({
    reason: z.string().optional(),
    reschedule: z.boolean().optional().default(true),
  }).optional(),
};

export interface ListTasksQuery {
  status?: TaskStatus;
  priority?: TaskPriority;
  taskType?: TaskType;
  category?: TaskCategory;
  preferredTime?: PreferredTime;
  difficulty?: TaskDifficulty;
  goalId?: string;
  courseId?: string;
  dueDateFrom?: string;
  dueDateTo?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateTaskInput {
  goalId?: string | null;
  courseId?: string | null;
  title: string;
  description?: string | null;
  category?: TaskCategory;
  taskType?: TaskType;
  estimatedDuration?: number;
  estimatedDurationMinutes?: number;
  actualDurationMinutes?: number | null;
  priority?: TaskPriority;
  status?: TaskStatus;
  deadline?: string | null;
  dueDate?: string | null;
  preferredTime?: PreferredTime;
  difficulty?: TaskDifficulty;
  prerequisiteIds?: string[];
  autoSchedule?: boolean;
}

export type UpdateTaskInput = z.infer<typeof updateTaskSchema.body>;
export type CompleteTaskInput = z.infer<NonNullable<typeof completeTaskSchema.body>>;
export type SkipTaskInput = z.infer<NonNullable<typeof skipTaskSchema.body>>;
