import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { UserPreferences } from '../types';

const MOCK_PREFERENCES: UserPreferences = {
  id: 'pref_101',
  userId: 'usr_demo_101',
  workHoursStart: '09:00',
  workHoursEnd: '17:30',
  workDays: '1,2,3,4,5',
  energyPattern: 'MORNING_BIRD',
  autonomyLevel: 'SUGGEST_ONLY',
  replanSensitivity: 'MEDIUM',
  notificationsEnabled: true,
};

export function useUserSettings() {
  const queryClient = useQueryClient();

  const {
    data: preferences = MOCK_PREFERENCES,
    isLoading,
    isError,
  } = useQuery<UserPreferences>({
    queryKey: ['users', 'preferences'],
    queryFn: () => api.get<UserPreferences>('/users/preferences', MOCK_PREFERENCES),
  });

  const updatePreferencesMutation = useMutation({
    mutationFn: async (payload: Partial<UserPreferences>) => {
      const updated: UserPreferences = {
        ...preferences,
        ...payload,
      };
      return api.patch<UserPreferences>('/users/preferences', payload, updated);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['users', 'preferences'], updated);
    },
  });

  return {
    preferences,
    isLoading,
    isError,
    updatePreferences: updatePreferencesMutation.mutateAsync,
    isUpdating: updatePreferencesMutation.isPending,
  };
}
