import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { AuthResponse, LoginPayload, SignupPayload, User } from '../types';

export function useAuth() {
  const queryClient = useQueryClient();

  const {
    data: user,
    isLoading,
    isError,
  } = useQuery<User | null>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const token = localStorage.getItem('zeitplan_access_token');
      if (!token) return null;
      try {
        return await api.get<User>('/auth/me');
      } catch {
        localStorage.removeItem('zeitplan_access_token');
        localStorage.removeItem('zeitplan_refresh_token');
        return null;
      }
    },
    retry: false,
  });

  const loginMutation = useMutation({
    mutationFn: async (payload: LoginPayload) => {
      const res = await api.post<AuthResponse>('/auth/login', payload);
      localStorage.setItem('zeitplan_access_token', res.tokens.accessToken);
      localStorage.setItem('zeitplan_refresh_token', res.tokens.refreshToken);
      return res.user;
    },
    onSuccess: (newUser) => {
      queryClient.setQueryData(['auth', 'me'], newUser);
      queryClient.invalidateQueries();
    },
  });

  const signupMutation = useMutation({
    mutationFn: async (payload: SignupPayload) => {
      const res = await api.post<AuthResponse>('/auth/signup', payload);
      localStorage.setItem('zeitplan_access_token', res.tokens.accessToken);
      localStorage.setItem('zeitplan_refresh_token', res.tokens.refreshToken);
      return res.user;
    },
    onSuccess: (newUser) => {
      queryClient.setQueryData(['auth', 'me'], newUser);
      queryClient.invalidateQueries();
    },
  });

  const logout = () => {
    const refreshToken = localStorage.getItem('zeitplan_refresh_token');
    if (refreshToken) void api.post('/auth/logout', { refreshToken }).catch(() => undefined);
    localStorage.removeItem('zeitplan_access_token');
    localStorage.removeItem('zeitplan_refresh_token');
    queryClient.clear();
    queryClient.setQueryData(['auth', 'me'], null);
  };

  return {
    user: user || null,
    isLoading,
    isError,
    isAuthenticated: Boolean(user),
    login: loginMutation.mutateAsync,
    isLoggingIn: loginMutation.isPending,
    signup: signupMutation.mutateAsync,
    isSigningUp: signupMutation.isPending,
    logout,
  };
}
