import { GoalStatus, AutonomyLevel } from '@prisma/client';

export type GoalFeasibilityStatus = 'FEASIBLE' | 'AT_RISK' | 'INFEASIBLE' | 'UNSCHEDULED';

export interface GoalFeasibilityResult {
  status: GoalFeasibilityStatus;
  ratio: number;
  workloadMinutes: number;
  availableCapacityMinutes: number;
  targetDate?: string;
  unplacedCount?: number;
  bottlenecks: string[];
  chainInfeasible?: boolean;
}

export interface GoalProgressResult {
  goalId: string;
  goalTitle: string;
  status: GoalStatus;
  totalTasks: number;
  completedTasks: number;
  remainingTasks: number;
  totalTasksCount?: number;
  completedTasksCount?: number;
  remainingTasksCount?: number;
  progress: number; // 0.0 to 1.0 authoritative task count progress
  weightedProgress: number; // 0.0 to 1.0 secondary duration-weighted progress
  totalMinutes: number;
  completedMinutes: number;
  remainingMinutes: number;
}

export interface GoalPlanPreview {
  goalId: string;
  goalTitle: string;
  targetDate?: string;
  taskCount: number;
  estimatedWorkloadMinutes: number;
  availableCapacityMinutes: number;
  feasibility: GoalFeasibilityResult;
  canCommit: boolean;
  autonomyLevel: AutonomyLevel;
  tasks: Array<{
    id: string;
    title: string;
    estimatedDurationMinutes: number;
    deadline?: string;
    priority: string;
    prerequisiteCount: number;
  }>;
}

export interface GoalPlanExecutionResult {
  goalId: string;
  goal?: any;
  tasks: any[];
  scheduleBlocks: any[];
  scheduleCommitted: boolean;
  feasibilityStatus: GoalFeasibilityStatus;
  feasibilityRatio: number;
  totalWorkloadMinutes?: number;
  availableCapacityMinutes?: number;
  feasibility: GoalFeasibilityResult;
  scheduledBlocksCount: number;
  auditEventId?: string;
  previewOnly?: boolean;
  requiresConfirmation?: boolean;
  message: string;
}
