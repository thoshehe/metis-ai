import { useAuth } from '../hooks/useAuth';
import { mockShellData, ShellData } from '../mocks/shell';
import { usePlanStore } from './store';

export function useShellData(): ShellData & { isAuthenticated: boolean; logout: () => void } {
  const [storeState] = usePlanStore();

  // Gracefully handle auth hook even if user is not logged in (e.g. preview mode)
  let authUser: { name?: string | null; timezone?: string; email?: string | null } | null = null;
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

  const isGoogleConnected = storeState.settings?.googleCalendarConnected ?? true;
  const context = {
    ...mockShellData.context,
    calendarSyncDisplay: isGoogleConnected
      ? 'Google Calendar · synced 2 min ago'
      : 'Google Calendar · not connected',
    calendarSyncMobileDisplay: isGoogleConnected
      ? 'Synced 2m ago'
      : 'Not connected',
  };

  if (authUser) {
    const zone = authUser.timezone || 'UTC';
    context.dateDisplay = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: zone }).format(new Date());
    context.timezoneDisplay = zone;
    context.calendarSyncDisplay = 'Google Calendar · connection unverified';
    context.calendarSyncMobileDisplay = 'Connection unverified';
  }
  return {
    user: {
      name: authUser?.name || mockShellData.user.name,
      plan: authUser ? 'Student' : mockShellData.user.plan,
      avatarText: (authUser?.name?.charAt(0) || mockShellData.user.avatarText).toUpperCase(),
    },
    context,
    isAuthenticated,
    logout: logoutFn,
  };
}
