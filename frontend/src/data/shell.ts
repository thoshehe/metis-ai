import { useAuth } from '../hooks/useAuth';
import { mockShellData, ShellData } from '../mocks/shell';

export function useShellData(): ShellData & { isAuthenticated: boolean; logout: () => void } {
  // Gracefully handle auth hook even if user is not logged in (e.g. preview mode)
  let authUser: { name?: string | null; email?: string | null } | null = null;
  let isAuthenticated = false;
  let logoutFn = () => {};

  try {
    const auth = useAuth();
    authUser = auth.user;
    isAuthenticated = auth.isAuthenticated;
    logoutFn = auth.logout;
  } catch {
    // In preview mode or outside auth provider
  }

  return {
    user: {
      name: authUser?.name || mockShellData.user.name,
      plan: mockShellData.user.plan,
      avatarText: (authUser?.name?.charAt(0) || mockShellData.user.avatarText).toUpperCase(),
    },
    context: mockShellData.context,
    isAuthenticated,
    logout: logoutFn,
  };
}
