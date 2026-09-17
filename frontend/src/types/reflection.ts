export type ReflectionPeriod = 'DAILY' | 'WEEKLY';

export interface ReflectionMetric {
  id: string;
  userId: string;
  date: string; // ISO string
  periodType: ReflectionPeriod;
  scheduleAdherenceRate: number; // 0.0 to 1.0 (e.g. 0.85 = 85%)
  replanAcceptanceRate: number; // 0.0 to 1.0
  tasksCompleted: number;
  tasksSkipped: number;
  totalFocusMinutes: number;
  completionRate?: number;
  missRate?: number;
  rescheduleRate?: number;
  durationAccuracy?: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface ReflectionSummary {
  period: ReflectionPeriod;
  averageAdherence: number;
  totalTasksCompleted: number;
  totalTasksSkipped: number;
  totalFocusHours: number;
  streakDays: number;
  completionRate?: number;
  missRate?: number;
  rescheduleRate?: number;
  durationAccuracy?: number;
  workloadPressure?: string;
  observations?: string[];
  recommendations?: string[];
  metrics: ReflectionMetric[];
}
