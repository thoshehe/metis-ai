import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';

export interface ScheduleQualityFactor {
  name: string;
  scoreImpact: number;
  description: string;
}

export interface ScheduleQualityScore {
  overallScore: number;
  factors: ScheduleQualityFactor[];
  summary: string;
}

export function useScheduleQuality() {
  const { data, isLoading, isError, refetch } = useQuery<ScheduleQualityScore>({
    queryKey: ['planner', 'quality'],
    queryFn: () => api.get<ScheduleQualityScore>('/planner/quality'),
  });

  return {
    quality: data || {
      overallScore: 100,
      factors: [],
      summary: 'Schedule quality pending calculation',
    },
    isLoading,
    isError,
    refetch,
  };
}
