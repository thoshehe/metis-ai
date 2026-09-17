export type ReplanTrigger = 'MISSED_TASK' | 'NEW_EVENT' | 'SCHEDULE_DRIFT' | 'MANUAL' | 'GOAL_CHANGE';
export type ReplanUserAction = 'PENDING' | 'ACCEPTED' | 'UNDONE';

export interface ReplanEvent {
  id: string;
  userId: string;
  triggeredBy: ReplanTrigger;
  affectedTaskIds: string[];
  reason: string;
  previousScheduleBlockId?: string | null;
  newScheduleBlockId?: string | null;
  userAction: ReplanUserAction;
  metadata?: {
    driftMinutes?: number;
    tasksRescheduledCount?: number;
    explanation?: string;
    originalSlot?: { start: string; end: string };
    newSlot?: { start: string; end: string };
    [key: string]: unknown;
  } | null;
  createdAt: string;
  updatedAt?: string;
}
