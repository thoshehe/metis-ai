import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { ReplanEvent } from '../types';

export function useReplanFeed() {
  const queryClient = useQueryClient();

  const {
    data: feed = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<ReplanEvent[]>({
    queryKey: ['replan', 'feed'],
    queryFn: () => api.get<ReplanEvent[]>('/replan/feed'),
  });

  const acceptReplanMutation = useMutation({
    mutationFn: async (replanId: string) => {
      return api.post<ReplanEvent>(`/replan/${replanId}/accept`, {});
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<ReplanEvent[]>(['replan', 'feed'], (old = []) =>
        old.map((item) => (item.id === updated.id ? updated : item))
      );
      queryClient.invalidateQueries({ queryKey: ['replan', 'feed'] });
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
    },
  });

  const undoReplanMutation = useMutation({
    mutationFn: async (replanId: string) => {
      return api.post<ReplanEvent>(`/replan/${replanId}/undo`, {});
    },
    onSuccess: (updated) => {
      queryClient.setQueryData<ReplanEvent[]>(['replan', 'feed'], (old = []) =>
        old.map((item) => (item.id === updated.id ? updated : item))
      );
      queryClient.invalidateQueries({ queryKey: ['replan', 'feed'] });
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
      queryClient.invalidateQueries({ queryKey: ['planner', 'quality'] });
    },
  });

  return {
    feed,
    isLoading,
    isError,
    refetch,
    acceptReplan: acceptReplanMutation.mutateAsync,
    undoReplan: undoReplanMutation.mutateAsync,
    isPendingAction: acceptReplanMutation.isPending || undoReplanMutation.isPending,
  };
}
