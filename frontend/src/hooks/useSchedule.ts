import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { DaySchedule, GenerateSchedulePayload } from '../types';

function createEmptyTodaySchedule(): DaySchedule {
  const todayStr = new Date().toISOString().split('T')[0];
  return {
    date: todayStr,
    blocks: [],
    totalPlannedMinutes: 0,
    focusMinutes: 0,
    fixedMinutes: 0,
  };
}

export function useSchedule() {
  const queryClient = useQueryClient();
  const emptyToday = createEmptyTodaySchedule();

  const {
    data: todaySchedule = emptyToday,
    isLoading: isLoadingToday,
    isError: isErrorToday,
  } = useQuery<DaySchedule>({
    queryKey: ['schedule', 'today'],
    queryFn: async () => (await api.get<{ days: DaySchedule[] }>('/schedule?range=today')).days[0],
  });

  const {
    data: weekSchedule = [],
    isLoading: isLoadingWeek,
  } = useQuery<DaySchedule[]>({
    queryKey: ['schedule', 'week'],
    queryFn: async () => (await api.get<{ days: DaySchedule[] }>('/schedule?range=week')).days,
  });

  const generateScheduleMutation = useMutation({
    mutationFn: async (payload: GenerateSchedulePayload) => {
      const startDate = payload.startDate || new Date().toISOString();
      let endDate = payload.endDate;
      if (!endDate) {
        const d = new Date(startDate);
        d.setDate(d.getDate() + (payload.days || 7));
        endDate = d.toISOString();
      }

      return api.post<{ blocksCreated: number; schedule?: DaySchedule; unscheduledTasks?: any[] }>(
        '/planner/generate',
        {
          startDate,
          endDate,
          bufferMinutes: payload.bufferMinutes ?? 10,
          taskIds: payload.taskIds,
        }
      );
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
      queryClient.invalidateQueries({ queryKey: ['calendar'] });
      queryClient.invalidateQueries({ queryKey: ['planner', 'quality'] });
    },
  });

  return {
    todaySchedule,
    isLoadingToday,
    isErrorToday,
    weekSchedule,
    isLoadingWeek,
    generateSchedule: generateScheduleMutation.mutateAsync,
    isGeneratingSchedule: generateScheduleMutation.isPending,
  };
}
