import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { PlanningRisksResponse, PlanningRiskItem, RiskSeverity } from '../types';

export interface UsePlanningRisksOptions {
  startDate?: string;
  endDate?: string;
  horizonDays?: number;
  severity?: RiskSeverity;
}

const SEVERITY_WEIGHTS: Record<RiskSeverity, number> = {
  CRITICAL: 4,
  HIGH: 3,
  MEDIUM: 2,
  LOW: 1,
};

export function usePlanningRisks(options?: UsePlanningRisksOptions) {
  const queryParams = new URLSearchParams();
  if (options?.startDate) queryParams.set('startDate', options.startDate);
  if (options?.endDate) queryParams.set('endDate', options.endDate);
  if (options?.horizonDays) queryParams.set('horizonDays', options.horizonDays.toString());
  if (options?.severity) queryParams.set('severity', options.severity);

  const queryString = queryParams.toString();
  const endpoint = queryString ? `/planner/risks?${queryString}` : '/planner/risks';

  const { data, isLoading, isError, error, refetch } = useQuery<PlanningRisksResponse>({
    queryKey: ['planner', 'risks', options],
    queryFn: () => api.get<PlanningRisksResponse>(endpoint),
  });

  // Treat the backend risks collection as the source of truth for active risks (Constraint 3)
  const risks: PlanningRiskItem[] = data?.risks ?? [];

  // Determine the highest-severity active risk
  const highestSeverityRisk: PlanningRiskItem | null =
    risks.length > 0
      ? [...risks].sort(
          (a, b) => (SEVERITY_WEIGHTS[b.severity] || 0) - (SEVERITY_WEIGHTS[a.severity] || 0)
        )[0]
      : null;

  return {
    data,
    risks,
    highestSeverityRisk,
    opportunities: data?.opportunities ?? [],
    capacitySummary: data?.capacitySummary,
    isLoading,
    isError,
    error,
    refetch,
  };
}
