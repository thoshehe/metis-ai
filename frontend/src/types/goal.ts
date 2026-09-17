import { Task, TaskPriority, TaskType } from './task';
import { Course } from './course';

export type GoalStatus =
  | 'ACTIVE'
  | 'DECOMPOSED'
  | 'PLANNED'
  | 'IN_PROGRESS'
  | 'COMPLETED'
  | 'ARCHIVED'
  | 'CANCELLED';

export interface Goal {
  id: string;
  userId: string;
  courseId?: string | null;
  course?: Course | null;
  title: string;
  description?: string | null;
  targetDate?: string | null;
  status: GoalStatus;
  feasibilityStatus?: 'FEASIBLE' | 'AT_RISK' | 'INFEASIBLE' | null;
  feasibilityRatio?: number | null;
  feasibilityDetails?: any;
  progress?: number;
  weightedProgress?: number;
  totalTasksCount?: number;
  completedTasksCount?: number;
  remainingTasksCount?: number;
  totalWorkloadMinutes?: number;
  remainingWorkloadMinutes?: number;
  tasks?: Task[];
  createdAt?: string;
  updatedAt?: string;
}

export interface DecomposedTaskDraft {
  title: string;
  description?: string;
  estimatedDurationMinutes: number;
  priority: TaskPriority;
  taskType?: TaskType;
  suggestedDayOffset?: number;
}

export interface DecomposeGoalResult {
  summary: string;
  tasks: DecomposedTaskDraft[];
  estimatedTotalHours: number;
  recommendedPace: string;
}

export interface DecomposeGoalPayload {
  goalTitle: string;
  goalDescription?: string;
  targetDate?: string | null;
  courseId?: string | null;
}

export interface CreateGoalPayload {
  title: string;
  description?: string;
  targetDate?: string | null;
  courseId?: string | null;
  autoDecompose?: boolean;
}

export interface UpdateGoalPayload {
  title?: string;
  description?: string | null;
  targetDate?: string | null;
  courseId?: string | null;
  status?: GoalStatus;
}
