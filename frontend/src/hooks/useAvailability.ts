import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { Availability, CreateAvailabilityInput, DayOfWeek, UpdateAvailabilityInput } from '../types';

export function timeStringToIso(timeStr: string, isNextDay = false): string {
  if (timeStr.includes('T')) return timeStr;
  const [hoursStr, minutesStr] = timeStr.split(':');
  const hours = parseInt(hoursStr, 10) || 0;
  const minutes = parseInt(minutesStr, 10) || 0;
  const day = isNextDay ? 2 : 1;
  return new Date(Date.UTC(1970, 0, day, hours, minutes, 0, 0)).toISOString();
}

export function isoToTimeString(isoStr: string): string {
  try {
    const d = new Date(isoStr);
    const hours = String(d.getUTCHours()).padStart(2, '0');
    const minutes = String(d.getUTCMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  } catch {
    return '09:00';
  }
}

export function formatTimeDisplay(isoStr: string): string {
  try {
    const d = new Date(isoStr);
    const h = d.getUTCHours();
    const m = d.getUTCMinutes();
    const period = h >= 12 ? 'PM' : 'AM';
    const displayH = h % 12 === 0 ? 12 : h % 12;
    const displayM = m === 0 ? '00' : String(m).padStart(2, '0');
    return `${displayH}:${displayM} ${period}`;
  } catch {
    return isoStr;
  }
}

export const DAY_ORDER: Record<DayOfWeek, number> = {
  MONDAY: 1,
  TUESDAY: 2,
  WEDNESDAY: 3,
  THURSDAY: 4,
  FRIDAY: 5,
  SATURDAY: 6,
  SUNDAY: 7,
};

export const DAY_LABELS: Record<DayOfWeek, string> = {
  MONDAY: 'Monday',
  TUESDAY: 'Tuesday',
  WEDNESDAY: 'Wednesday',
  THURSDAY: 'Thursday',
  FRIDAY: 'Friday',
  SATURDAY: 'Saturday',
  SUNDAY: 'Sunday',
};

export function useAvailability() {
  const queryClient = useQueryClient();

  const {
    data: availabilities = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<Availability[]>({
    queryKey: ['availability'],
    queryFn: async () => {
      const res = await api.get<Availability[]>('/availability');
      return (res || []).sort((a, b) => {
        const dayDiff = (DAY_ORDER[a.dayOfWeek] || 0) - (DAY_ORDER[b.dayOfWeek] || 0);
        if (dayDiff !== 0) return dayDiff;
        return new Date(a.startTime).getTime() - new Date(b.startTime).getTime();
      });
    },
  });

  const createMutation = useMutation({
    mutationFn: async (input: { dayOfWeek: DayOfWeek; startTime: string; endTime: string }) => {
      let startIso = input.startTime.includes('T') ? input.startTime : timeStringToIso(input.startTime);
      let endIso = input.endTime.includes('T') ? input.endTime : timeStringToIso(input.endTime);

      if (new Date(endIso) <= new Date(startIso)) {
        endIso = timeStringToIso(input.endTime, true);
      }

      const payload: CreateAvailabilityInput = {
        dayOfWeek: input.dayOfWeek,
        startTime: startIso,
        endTime: endIso,
      };

      return api.post<Availability>('/availability', payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      queryClient.invalidateQueries({ queryKey: ['planner'] });
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({
      id,
      ...input
    }: {
      id: string;
      dayOfWeek?: DayOfWeek;
      startTime?: string;
      endTime?: string;
    }) => {
      const payload: UpdateAvailabilityInput = {};
      if (input.dayOfWeek) payload.dayOfWeek = input.dayOfWeek;
      if (input.startTime) {
        payload.startTime = input.startTime.includes('T')
          ? input.startTime
          : timeStringToIso(input.startTime);
      }
      if (input.endTime) {
        payload.endTime = input.endTime.includes('T')
          ? input.endTime
          : timeStringToIso(input.endTime);
      }

      if (payload.startTime && payload.endTime && new Date(payload.endTime) <= new Date(payload.startTime)) {
        payload.endTime = timeStringToIso(input.endTime!, true);
      }

      return api.put<Availability>(`/availability/${id}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      queryClient.invalidateQueries({ queryKey: ['planner'] });
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      return api.delete<{ message: string; deletedId: string }>(`/availability/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['availability'] });
      queryClient.invalidateQueries({ queryKey: ['planner'] });
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
    },
  });

  return {
    availabilities,
    isLoading,
    isError,
    refetch,
    createAvailability: createMutation.mutateAsync,
    isCreating: createMutation.isPending,
    updateAvailability: updateMutation.mutateAsync,
    isUpdating: updateMutation.isPending,
    deleteAvailability: deleteMutation.mutateAsync,
    isDeleting: deleteMutation.isPending,
  };
}
