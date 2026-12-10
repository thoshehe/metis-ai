import { TaskCategory } from '@prisma/client';

export type EvidenceLevel = 'insufficient_data' | 'weak_signal' | 'actionable';

export type TimeOfDayBucket = 'MORNING' | 'AFTERNOON' | 'EVENING' | 'NIGHT';

export type WorkloadPressure = 'LOW' | 'OPTIMAL' | 'HIGH' | 'OVERLOADED';

export interface CategoryMetricDetail {
  category: TaskCategory;
  scheduledCount: number;
  completedCount: number;
  missedCount: number;
  completionRate: number;
  missRate: number;
  evidence: EvidenceLevel;
  durationAccuracy?: number;
  durationAdjustmentFactor?: number;
}

export interface TimeOfDayMetricDetail {
  period: TimeOfDayBucket;
  scheduledCount: number;
  completedCount: number;
  missedCount: number;
  completionRate: number;
  missRate: number;
  evidence: EvidenceLevel;
}

export interface WorkloadBreakdown {
  availableMinutes: number;
  scheduledMinutes: number;
  completedMinutes: number;
  missedMinutes: number;
  unscheduledMinutes: number;
  utilizationRate: number;
  workloadPressure: WorkloadPressure;
}

export interface EvidenceSummary {
  totalObservations: number;
  confidence: EvidenceLevel;
  claimAllowed: boolean;
  recommendationAllowed: boolean;
}

export interface ReflectionStructuredResult {
  period: 'DAILY' | 'WEEKLY';
  startDate: string;
  endDate: string;
  measuredTaskCount: number;
  eligibleBlocksCount: number;
  completedBlocksCount: number;
  missedBlocksCount: number;
  cancelledBlocksCount: number;
  completionRate: number;
  missRate: number;
  scheduleAdherenceRate: number;
  rescheduleRate: number;
  durationAccuracy: number; // Median actual/estimated ratio
  durationAdjustmentFactor: number; // Clamped in [0.75, 2.0]
  totalFocusMinutes: number;
  timeOfDayAnalysis: Record<TimeOfDayBucket, TimeOfDayMetricDetail>;
  categoryAnalysis: Partial<Record<TaskCategory, CategoryMetricDetail>>;
  workload: WorkloadBreakdown;
  evidenceSummary: EvidenceSummary;
  bestCompletionPeriod: TimeOfDayBucket | null;
  observations: string[];
  recommendations: string[];
}

export interface DerivedPlanningProfile {
  durationAdjustmentFactor: number; // e.g. 1.0 or category specific
  categoryAdjustmentFactors: Partial<Record<TaskCategory, number>>;
  bestCompletionPeriod: TimeOfDayBucket | null;
  averageCompletionRate: number;
  averageScheduleAdherence: number;
  missRate: number;
  rescheduleRate: number;
  workloadPressure: WorkloadPressure;
}
