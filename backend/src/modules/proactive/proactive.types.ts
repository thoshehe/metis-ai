import { RiskType, RiskSeverity, AutonomyLevel } from '@prisma/client';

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

export interface ProactivePlanningAnalysisResult {
  planningHorizon: {
    startDate: string;
    endDate: string;
    horizonDays: number;
  };
  autonomyLevel: AutonomyLevel;
  capacitySummary: CapacitySummary;
  risksCount: number;
  risks: PlanningRiskItem[];
  opportunities: PlanningRiskItem[];
  autoScheduledActions?: any[];
}
