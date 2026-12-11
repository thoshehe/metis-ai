import { useQuery } from '@tanstack/react-query';
import { api } from '../lib/api';
import { ReflectionSummary } from '../types';

const EMPTY_SUMMARY: ReflectionSummary = {
  period: 'WEEKLY',
  averageAdherence: 0,
  totalTasksCompleted: 0,
  totalTasksSkipped: 0,
  totalFocusHours: 0,
  streakDays: 0,
  metrics: [],
};

export function useReflectionMetrics() {
  const {
    data: summary = EMPTY_SUMMARY,
    isLoading,
    isError,
    refetch,
  } = useQuery<ReflectionSummary>({
    queryKey: ['reflection', 'weekly'],
    queryFn: async () => {
      const result = await api.get<{summary: ReflectionSummary & {averageAdherenceRate:number}; metrics:ReflectionSummary['metrics']}>('/reflection/metrics?range=week');
      return {...result.summary,period:'WEEKLY',averageAdherence:result.summary.averageAdherenceRate,metrics:result.metrics} as ReflectionSummary;
    },
  });

  return {
    summary,
    metrics: summary.metrics || [],
    isLoading,
    isError,
    refetch,
  };
}
