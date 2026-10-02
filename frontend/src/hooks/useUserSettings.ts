import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { UserPreferences } from '../types';

export function useUserSettings() {
  const queryClient = useQueryClient();

  const {
    data: preferences,
    isLoading,
    isError,
  } = useQuery<UserPreferences>({
    queryKey: ['users', 'preferences'],
    queryFn: () => api.get<UserPreferences>('/users/me/preferences'),
  });

  const updatePreferencesMutation = useMutation({
    mutationFn: async (payload: Partial<UserPreferences>) => {
      return api.put<UserPreferences>('/users/me/preferences', payload);
    },
    onSuccess: (updated) => {
      queryClient.setQueryData(['users', 'preferences'], updated);
      queryClient.invalidateQueries({ queryKey: ['users', 'preferences'] });
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
    },
  });

  return {
    preferences: preferences || null,
    isLoading,
    isError,
    updatePreferences: updatePreferencesMutation.mutateAsync,
    isUpdating: updatePreferencesMutation.isPending,
  };
}
