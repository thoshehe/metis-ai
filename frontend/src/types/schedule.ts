import { Task } from './task';

export type ScheduleBlockType = 'FIXED' | 'FLEXIBLE' | 'EXTERNAL';
export type ScheduleBlockSource = 'USER' | 'AI' | 'CALENDAR_SYNC';
export type ScheduleBlockStatus = 'PLANNED' | 'COMPLETED' | 'MISSED' | 'CANCELLED';

export interface ScheduleBlock {
  id: string;
  taskId?: string | null;
  task?: Task | null;
  userId: string;
  title?: string | null;
  startTime: string; // ISO string
  endTime: string; // ISO string
  status?: ScheduleBlockStatus;
  type: ScheduleBlockType;
  source: ScheduleBlockSource;
  reason?: string | null;
  isLocked: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type CalendarEventType = 'FIXED_EVENT' | 'SCHEDULED_TASK';

export interface CalendarEvent {
  id: string;
  userId: string;
  title: string;
  description?: string | null;
  startTime: string; // ISO string
  endTime: string; // ISO string
  eventType: CalendarEventType;
  createdAt?: string;
  updatedAt?: string;
}

export type DayOfWeek =
  | 'MONDAY'
  | 'TUESDAY'
  | 'WEDNESDAY'
  | 'THURSDAY'
  | 'FRIDAY'
  | 'SATURDAY'
  | 'SUNDAY';

export interface Availability {
  id: string;
  userId: string;
  dayOfWeek: DayOfWeek;
  startTime: string; // ISO string (time of day reference)
  endTime: string; // ISO string (time of day reference)
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateAvailabilityInput {
  dayOfWeek: DayOfWeek;
  startTime: string;
  endTime: string;
}

export interface UpdateAvailabilityInput {
  dayOfWeek?: DayOfWeek;
  startTime?: string;
  endTime?: string;
}

export interface DaySchedule {
  date: string; // YYYY-MM-DD
  blocks: ScheduleBlock[];
  totalPlannedMinutes: number;
  focusMinutes: number;
  fixedMinutes: number;
}

export interface GenerateSchedulePayload {
  startDate?: string;
  endDate?: string;
  days?: number;
  taskIds?: string[];
  preserveLockedBlocks?: boolean;
  bufferMinutes?: number;
}

export interface UnscheduledTask {
  taskId: string;
  taskTitle: string;
  remainingMinutes: number;
  reason: 'NO_AVAILABLE_TIME' | 'DEADLINE_CONFLICT' | 'DEPENDENCY_NOT_COMPLETED' | 'INSUFFICIENT_TIME';
  details?: string;
}

export interface SchedulingResult {
  scheduleBlocks: any[];
  unscheduledTasks: UnscheduledTask[];
  metadata: {
    planningStart: string;
    planningEnd: string;
    tasksConsidered: number;
    tasksScheduled: number;
    tasksUnscheduled: number;
    totalScheduledMinutes: number;
  };
  createdBlocks?: ScheduleBlock[];
}

