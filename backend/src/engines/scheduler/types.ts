import {
  TaskPriority,
  ScheduleBlockType,
  ScheduleBlockSource,
  Task,
  ScheduleBlock,
  UserPreferences,
  Course,
  Availability,
  CalendarEvent,
  EnergyPattern,
  PreferredTime,
  TaskDifficulty,
  PrimaryStruggle,
} from '@prisma/client';

export type TaskWithDetails = Task & {
  course?: Course | null;
  goal?: { id: string; title: string } | null;
  prerequisites?: { id: string; title: string; status: string }[];
  dependents?: { id: string; title: string; status: string }[];
};

export interface TimeSlot {
  startTime: Date;
  endTime: Date;
  durationMinutes: number;
}

export interface ProposedSchedulePlacement {
  taskId: string;
  taskTitle: string;
  startTime: Date;
  endTime: Date;
  type: ScheduleBlockType;
  source: ScheduleBlockSource;
  score: number; // energy/priority alignment score
  reason: string;
  isLocked?: boolean;
}

export type UnscheduledReason =
  | 'NO_AVAILABLE_TIME'
  | 'DEADLINE_CONFLICT'
  | 'DEPENDENCY_NOT_COMPLETED'
  | 'INSUFFICIENT_TIME';

export interface UnscheduledTask {
  taskId: string;
  taskTitle: string;
  remainingMinutes: number;
  reason: UnscheduledReason;
  details?: string;
}

export interface SchedulingMetadata {
  planningStart: Date;
  planningEnd: Date;
  tasksConsidered: number;
  tasksScheduled: number;
  tasksUnscheduled: number;
  totalScheduledMinutes: number;
}

export interface SchedulingResult {
  scheduleBlocks: ProposedSchedulePlacement[];
  unscheduledTasks: UnscheduledTask[];
  metadata: SchedulingMetadata;
}

export interface PlanningContext {
  workSchedule?: { workDays: string; workHoursStart: string; workHoursEnd: string };
  userId: string;
  userTimezone?: string;
  energyPattern?: EnergyPattern;
  primaryStruggle?: PrimaryStruggle;
  planningWindow: {
    startDate: Date;
    endDate: Date;
  };
  tasks: TaskWithDetails[];
  availability: Availability[];
  calendarEvents: CalendarEvent[];
  existingScheduleBlocks: ScheduleBlock[];
  bufferMinutes?: number;
}

export interface ScheduleQualityFactor {
  name: string;
  scoreImpact: number; // e.g. +12, -4
  description: string;
}

export interface ScheduleQualityScore {
  overallScore: number; // 0 to 100
  factors: ScheduleQualityFactor[];
  summary: string;
}

export interface ScheduleCalculationResult {
  placedBlocks: ProposedSchedulePlacement[];
  unplacedTasks: {
    task: TaskWithDetails;
    reason: string;
  }[];
  conflictsDetected: {
    existingBlockId: string;
    description: string;
  }[];
  qualityScore: ScheduleQualityScore;
  explanation: string;
}

export interface EnergyWindow {
  startHour: number;
  endHour: number;
  multiplier: number; // energy multiplier: >1.0 means peak energy
}

export interface ScheduleConstraintParams {
  tasks: TaskWithDetails[];
  existingBlocks: ScheduleBlock[];
  preferences: UserPreferences;
  startDate: Date;
  daysToSchedule: number;
}

export interface ReplanMissedTaskParams {
  task: TaskWithDetails;
  existingBlocks: ScheduleBlock[];
  preferences: UserPreferences;
  fromTime: Date;
  horizonDays?: number;
}

export interface ReplanResult {
  suggestedPlacement: ProposedSchedulePlacement | null;
  previousBlockId?: string;
  reason: string;
}

