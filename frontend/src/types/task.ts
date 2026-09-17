import { Course } from './course';

export type TaskPriority = 'LOW' | 'MEDIUM' | 'HIGH' | 'URGENT';
export type TaskStatus = 'PENDING' | 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'SKIPPED' | 'CANCELLED';
export type TaskType =
  | 'STUDY'
  | 'PRACTICE'
  | 'READING'
  | 'FLASHCARDS'
  | 'ASSIGNMENT'
  | 'REVISION'
  | 'GENERAL'
  | 'EXAM';

export type TaskCategory =
  | 'STUDY'
  | 'ASSIGNMENT'
  | 'PROJECT'
  | 'PERSONAL'
  | 'WORK'
  | 'OTHER';

export type PreferredTime =
  | 'ANY'
  | 'MORNING'
  | 'AFTERNOON'
  | 'EVENING'
  | 'NIGHT';

export type TaskDifficulty =
  | 'EASY'
  | 'MEDIUM'
  | 'HARD';

export interface Task {
  id: string;
  goalId?: string | null;
  courseId?: string | null;
  course?: Course | null;
  userId: string;
  title: string;
  description?: string | null;
  category?: TaskCategory;
  taskType?: TaskType;
  estimatedDuration?: number;
  estimatedDurationMinutes: number;
  actualDurationMinutes?: number | null;
  priority: TaskPriority;
  status: TaskStatus;
  deadline?: string | null;
  dueDate?: string | null;
  preferredTime?: PreferredTime;
  difficulty?: TaskDifficulty;
  prerequisites?: Task[];
  dependents?: Task[];
  completedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateTaskPayload {
  title: string;
  description?: string;
  goalId?: string | null;
  courseId?: string | null;
  category?: TaskCategory;
  taskType?: TaskType;
  estimatedDuration?: number;
  estimatedDurationMinutes?: number;
  priority?: TaskPriority;
  status?: TaskStatus;
  deadline?: string | null;
  dueDate?: string | null;
  preferredTime?: PreferredTime;
  difficulty?: TaskDifficulty;
  prerequisiteIds?: string[];
  autoSchedule?: boolean;
}

export interface UpdateTaskPayload {
  title?: string;
  description?: string | null;
  goalId?: string | null;
  courseId?: string | null;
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
}
