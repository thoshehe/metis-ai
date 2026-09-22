import { TaskPriority, TaskType, TaskCategory } from '@prisma/client';

export interface DecomposedTaskDraft {
  title: string;
  description?: string;
  estimatedDurationMinutes: number;
  priority: TaskPriority;
  taskType?: TaskType;
  category?: TaskCategory;
  suggestedDayOffset?: number; // e.g. +1 day, +3 days relative to today
  dependsOnIndices?: number[]; // 0-based indices of prerequisite tasks within the generated batch
}

export interface GoalDecompositionRequest {
  goalTitle: string;
  goalDescription?: string;
  targetDate?: Date | null;
  userContext?: {
    userName?: string;
    timezone?: string;
    energyPattern?: string;
    workHours?: string;
    courseName?: string;
    courseExamDate?: Date | null;
    primaryStruggle?: string;
    existingGoalsCount?: number;
    pendingTasksCount?: number;
  };
}

export interface GoalDecompositionResult {
  summary: string;
  tasks: DecomposedTaskDraft[];
  estimatedTotalHours: number;
  recommendedPace: string;
}

export interface IGoalDecompositionProvider {
  decomposeGoal(request: GoalDecompositionRequest): Promise<GoalDecompositionResult>;
}
