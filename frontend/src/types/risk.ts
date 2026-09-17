export type RiskType =
  | 'DEADLINE_RISK'
  | 'CAPACITY_SHORTAGE'
  | 'UNSCHEDULED_DEADLINE'
  | 'REPEATED_RESCHEDULING'
  | 'DURATION_RISK'
  | 'DEPENDENCY_RISK'
  | 'CALENDAR_PRESSURE'
  | 'WORKLOAD_CONCENTRATION'
  | 'AVAILABLE_CAPACITY';

export type RiskSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';

export interface SuggestedAction {
  actionType: 'REPLAN_SCHEDULE' | 'RESCHEDULE_TASK' | 'EXTEND_AVAILABILITY' | 'PULL_FORWARD' | 'REDUCE_SCOPE';
  description: string;
  params?: Record<string, any>;
}

export interface PlanningRiskItem {
  id: string;
  type: RiskType;
  severity: RiskSeverity;
  title: string;
  explanation: string;
  affectedTaskIds: string[];
  affectedScheduleBlockIds: string[];
  suggestedAction?: SuggestedAction;
  requiresConfirmation: boolean;
  metadata?: Record<string, any>;
  computedAt: string;
}

// Alias for flexibility
export type PlanningRisk = PlanningRiskItem;

export interface CapacitySummary {
  totalAvailableMinutes: number;
  fixedEventMinutes: number;
  lockedBlockMinutes: number;
  scheduledMinutes: number;
  effectiveWorkloadMinutes: number;
  availableCapacityMinutes: number;
  capacityDeficitMinutes: number;
  bufferPercent: number;
}

export interface PlanningRisksResponse {
  planningHorizon: {
    startDate: string;
    endDate: string;
    horizonDays: number;
  };
  autonomyLevel: string;
  capacitySummary: CapacitySummary;
  risksCount: number;
  risks: PlanningRiskItem[];
  opportunities: PlanningRiskItem[];
  autoScheduledActions?: any[];
}

export type ProactivePlanningAnalysisResult = PlanningRisksResponse;
