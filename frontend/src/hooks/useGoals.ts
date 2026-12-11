import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { CreateGoalPayload, DecomposeGoalResult, Goal } from '../types';

export function useGoals() {
  const queryClient = useQueryClient();

  const {
    data: goals = [],
    isLoading,
    isError,
    refetch,
  } = useQuery<Goal[]>({
    queryKey: ['goals'],
    queryFn: () => api.get<Goal[]>('/goals'),
  });

  const decomposeGoalMutation = useMutation({
    mutationFn: async (payload: {
      goalId?: string;
      goalTitle?: string;
      goalDescription?: string;
      courseId?: string | null;
      targetDate?: string | null;
      autoCreateTasks?: boolean;
    }) => {
      let targetGoalId = payload.goalId;
      if (!targetGoalId && payload.goalTitle) {
        const created = await api.post<{goal: Goal}>('/goals', {
          title: payload.goalTitle,
          description: payload.goalDescription,
          courseId: payload.courseId,
          targetDate: payload.targetDate,
        });
        targetGoalId = created.goal.id;
      }
      if (!targetGoalId) throw new Error('Goal ID or Title required');
      return api.post<DecomposeGoalResult>(`/goals/${targetGoalId}/decompose`, {
        autoCreateTasks: payload.autoCreateTasks ?? false,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
      queryClient.invalidateQueries({ queryKey: ['schedule'] });
    },
  });

  const createGoalMutation = useMutation({
    mutationFn: async (payload: CreateGoalPayload) => {
      return (await api.post<{goal: Goal}>('/goals', payload)).goal;
    },
    onSuccess: (newGoal) => {
      queryClient.setQueryData<Goal[]>(['goals'], (old = []) => [newGoal, ...old]);
      queryClient.invalidateQueries({ queryKey: ['goals'] });
    },
  });

  const deleteGoalMutation = useMutation({
    mutationFn: async (goalId: string) => {
      return api.delete(`/goals/${goalId}`);
    },
    onSuccess: (_, goalId) => {
      queryClient.setQueryData<Goal[]>(['goals'], (old = []) =>
        old.filter((g) => g.id !== goalId)
      );
      queryClient.invalidateQueries({ queryKey: ['goals'] });
      queryClient.invalidateQueries({ queryKey: ['tasks'] });
    },
  });

  return {
    goals,
    isLoading,
    isError,
    refetch,
    decomposeGoal: decomposeGoalMutation.mutateAsync,
    isDecomposing: decomposeGoalMutation.isPending,
    createGoal: createGoalMutation.mutateAsync,
    isCreatingGoal: createGoalMutation.isPending,
    deleteGoal: deleteGoalMutation.mutateAsync,
  };
}
