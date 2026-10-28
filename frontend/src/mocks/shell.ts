export interface ShellData {
  user: {
    name: string;
    plan: string;
    avatarText: string;
  };
  context: {
    dateDisplay: string;
    timezoneDisplay: string;
    calendarSyncDisplay: string;
    calendarSyncMobileDisplay: string;
  };
}

export const mockShellData: ShellData = {
  user: {
    name: 'Alex',
    plan: 'Pro Plan',
    avatarText: 'A',
  },
  context: {
    dateDisplay: 'Thu, Oct 24',
    timezoneDisplay: 'PDT (UTC-7)',
    calendarSyncDisplay: 'Google Calendar · synced 2 min ago',
    calendarSyncMobileDisplay: 'Synced 2m ago',
  },
};
