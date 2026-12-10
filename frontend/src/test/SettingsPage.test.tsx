import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within, fireEvent, waitFor } from '@testing-library/react';
import { api } from '../lib/api';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { SettingsPage } from '../pages/metis/SettingsPage';
import { HomePage } from '../pages/metis/HomePage';
import { PlanPage } from '../pages/metis/PlanPage';
import { planStoreActions } from '../data/store';

function renderSettingsApp(initialEntries = ['/settings']) {
  const client = new QueryClient();
  client.setQueryData(['auth', 'me'], null);
  return render(
    <QueryClientProvider client={client}>
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/home" element={<HomePage />} />
        <Route path="/" element={<HomePage />} />
        <Route path="/plan" element={<PlanPage />} />
      </Routes>
    </MemoryRouter></QueryClientProvider>
  );
}

describe('SettingsPage Component, Store Reactivity & Accessibility', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_METIS_PREVIEW', 'true');
    planStoreActions.resetStore();
    window.history.replaceState({}, '', '/settings');
  });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it('retains a failed work-hour edit and saves the exact minute on retry', async () => {
    const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
    const account = { id: 'student', name: 'Pat', timezone: 'Asia/Kolkata' };
    const preferences = { userId: account.id, workDays: '5', workHoursStart: '09:12', workHoursEnd: '20:07', autonomyLevel: 'MANUAL' };
    client.setQueryData(['auth', 'me'], account);
    localStorage.setItem('zeitplan_access_token', 'test-session');
    vi.spyOn(api, 'get').mockImplementation(async path => path === '/auth/me' ? account : path === '/calendar/events' ? [] : preferences);
    const write = vi.spyOn(api, 'request').mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({ ...preferences, workHoursStart: '18:13' });
    try {
      render(<QueryClientProvider client={client}><MemoryRouter><SettingsPage /></MemoryRouter></QueryClientProvider>);
      const start = await screen.findByLabelText('Working hours start');
      expect(write).not.toHaveBeenCalled();
      fireEvent.change(start, { target: { value: '18:13' } });
      const retry = await screen.findByRole('button', { name: 'Retry save' });
      expect(start).toHaveValue('18:13');
      fireEvent.click(retry);
      await waitFor(() => expect(screen.getByRole('status')).toHaveTextContent('Saved'));
      expect(write.mock.calls.map(call => JSON.parse(String(call[1]?.body)))).toEqual([
        { workHoursStart: '18:13' }, { workHoursStart: '18:13' },
      ]);
    } finally { localStorage.removeItem('zeitplan_access_token'); }
  });

  it('renders Settings screen with H1, subtitle, and plain text tabs Planning and Scheduling', () => {
    renderSettingsApp();

    expect(screen.getByRole('heading', { level: 1, name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByText('Changes save automatically.')).toBeInTheDocument();

    const tabs = screen.getAllByRole('tab');
    expect(tabs).toHaveLength(2);
    expect(tabs[0]).toHaveTextContent('Planning');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(tabs[1]).toHaveTextContent('Scheduling');
    expect(tabs[1]).toHaveAttribute('aria-selected', 'false');
  });

  it('renders Planning tab with 6 rows in ONE Card and Google Calendar integration card', () => {
    renderSettingsApp();

    // Row 1: Work days
    expect(screen.getByRole('heading', { level: 2, name: 'Work days' })).toBeInTheDocument();
    const dayGroup = screen.getByRole('group', { name: 'Work days' });
    expect(dayGroup).toBeInTheDocument();
    const dayButtons = screen.getAllByRole('button', { pressed: true });
    // Mon, Tue, Wed, Thu, Fri are pressed by default (5 days)
    expect(dayButtons).toHaveLength(5);

    // Row 2: Working hours
    expect(screen.getByRole('heading', { level: 2, name: 'Working hours' })).toBeInTheDocument();
    const workStart = screen.getByLabelText('Working hours start') as HTMLSelectElement;
    const workEnd = screen.getByLabelText('Working hours end') as HTMLSelectElement;
    expect(workStart.value).toBe('09:00');
    expect(workEnd.value).toBe('18:00');

    // Row 3: Break
    expect(screen.getByRole('heading', { level: 2, name: 'Break' })).toBeInTheDocument();
    const breakStart = screen.getByLabelText('Break start') as HTMLSelectElement;
    const breakEnd = screen.getByLabelText('Break end') as HTMLSelectElement;
    expect(breakStart.value).toBe('12:30');
    expect(breakEnd.value).toBe('13:30');

    // Row 4: Buffer between tasks
    expect(screen.getByRole('heading', { level: 2, name: 'Buffer between tasks' })).toBeInTheDocument();
    const bufferSelect = screen.getByLabelText('Buffer between tasks') as HTMLSelectElement;
    expect(bufferSelect.value).toBe('10');

    // Row 5: Daily focus target
    expect(screen.getByRole('heading', { level: 2, name: 'Daily focus target' })).toBeInTheDocument();
    const targetSelect = screen.getByLabelText('Daily focus target') as HTMLSelectElement;
    expect(targetSelect.value).toBe('360');
    expect(screen.getByText('30h (5 days)')).toBeInTheDocument();

    // Row 6: Time zone
    expect(screen.getByRole('heading', { level: 2, name: 'Time zone' })).toBeInTheDocument();
    expect(screen.getByText('PDT (UTC-7), detected automatically')).toBeInTheDocument();

    // Card 2: Google Calendar
    expect(screen.getByRole('heading', { level: 2, name: 'Google Calendar' })).toBeInTheDocument();
    expect(screen.getByText('Connected · primary calendar synced')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Disconnect' })).toBeInTheDocument();
  });

  it('changing daily focus target to 5h updates store and derived weekly target', async () => {
    const user = userEvent.setup();
    renderSettingsApp();

    const targetSelect = screen.getByLabelText('Daily focus target');
    await user.selectOptions(targetSelect, '300'); // 5h

    expect(screen.getByText('25h (5 days)')).toBeInTheDocument();
    // Live saved status indicator
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
  });

  it('shows non-blocking capacity warning note when daily target exceeds 75% of available working time', async () => {
    const user = userEvent.setup();
    renderSettingsApp();

    const targetSelect = screen.getByLabelText('Daily focus target');
    expect(screen.queryByText(/leave little slack for buffers/i)).not.toBeInTheDocument();

    // Select 6h 30m (390 min)
    await user.selectOptions(targetSelect, '390');
    expect(screen.getByText('Targets above 6h leave little slack for buffers.')).toBeInTheDocument();
  });

  it('changing work days to 4 days updates derived weekly target to 24h', async () => {
    const user = userEvent.setup();
    renderSettingsApp();

    // Click Friday chip to toggle it off
    const fridayChip = screen.getByRole('button', { name: 'Friday' });
    expect(fridayChip).toHaveAttribute('aria-pressed', 'true');
    await user.click(fridayChip);
    expect(fridayChip).toHaveAttribute('aria-pressed', 'false');

    // 6h x 4 days = 24h
    expect(screen.getByText('24h (4 days)')).toBeInTheDocument();
  });

  it('displays FormError when all work days are unselected', async () => {
    const user = userEvent.setup();
    renderSettingsApp();

    // Unselect Mon, Tue, Wed, Thu, Fri
    await user.click(screen.getByRole('button', { name: 'Monday' }));
    await user.click(screen.getByRole('button', { name: 'Tuesday' }));
    await user.click(screen.getByRole('button', { name: 'Wednesday' }));
    await user.click(screen.getByRole('button', { name: 'Thursday' }));
    await user.click(screen.getByRole('button', { name: 'Friday' }));

    expect(screen.getByText('Select at least one work day.')).toBeInTheDocument();
  });

  it('displays FormError when working end time is not after start time', async () => {
    const user = userEvent.setup();
    renderSettingsApp();

    const workStart = screen.getByLabelText('Working hours start');
    await user.selectOptions(workStart, '18:00'); // start = 18:00, end = 18:00

    expect(screen.getByText('End time must be after start time.')).toBeInTheDocument();
  });

  it('handles Google Calendar Disconnect dialog cancellation', async () => {
    const user = userEvent.setup();
    renderSettingsApp();

    const disconnectBtn = screen.getByRole('button', { name: 'Disconnect' });
    await user.click(disconnectBtn);

    // Radix Dialog opens
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();
    expect(within(dialog).getByRole('heading', { level: 2, name: 'Disconnect Google Calendar?' })).toBeInTheDocument();

    // Click Cancel
    const cancelBtn = within(dialog).getByRole('button', { name: 'Cancel' });
    await user.click(cancelBtn);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByText('Connected · primary calendar synced')).toBeInTheDocument();
  });

  it('handles Google Calendar Disconnect confirmation and reconnection', async () => {
    const user = userEvent.setup();
    renderSettingsApp();

    const disconnectBtn = screen.getByRole('button', { name: 'Disconnect' });
    await user.click(disconnectBtn);

    // Radix Dialog opens
    const dialog = await screen.findByRole('dialog');
    const confirmDisconnectBtn = within(dialog).getByRole('button', { name: 'Disconnect' });
    await user.click(confirmDisconnectBtn);

    // Dialog closed and status updated to Not connected in both Card and Shell Header
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getAllByText('Not connected').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('Google Calendar · not connected')).toBeInTheDocument();
    const connectBtn = screen.getByRole('button', { name: 'Connect' });
    expect(connectBtn).toBeInTheDocument();

    // Reconnecting
    await user.click(connectBtn);
    expect(screen.getByText('Connected · primary calendar synced')).toBeInTheDocument();
  });

  it('switches to Scheduling tab and renders 3 radio cards and locked switch', async () => {
    const user = userEvent.setup();
    renderSettingsApp();

    const schedulingTab = screen.getByRole('tab', { name: 'Scheduling' });
    await user.click(schedulingTab);

    expect(schedulingTab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByText('How much control should Metis have?')).toBeInTheDocument();

    // 3 radio cards
    const radioCards = screen.getAllByRole('radio');
    expect(radioCards).toHaveLength(3);

    // Default is "Suggest only"
    expect(radioCards[1]).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Default')).toBeInTheDocument();

    // Locked switch row
    const lockedSwitch = screen.getByRole('switch');
    expect(lockedSwitch).toHaveAttribute('aria-checked', 'true');
    expect(lockedSwitch).toHaveAttribute('aria-disabled', 'true');
    expect(lockedSwitch).toBeDisabled();
    expect(
      screen.getByText('Always ask before changing events with other people')
    ).toBeInTheDocument();
  });

  it('selecting Manual autonomy mode stores setting', async () => {
    const user = userEvent.setup();
    renderSettingsApp();

    await user.click(screen.getByRole('tab', { name: 'Scheduling' }));

    const manualCard = screen.getByRole('radio', { name: /manual/i });
    await user.click(manualCard);

    expect(manualCard).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('status')).toHaveTextContent('Saved');
  });

  it('selecting Auto-schedule opens confirmation dialog and handles cancel / switch', async () => {
    const user = userEvent.setup();
    renderSettingsApp();

    await user.click(screen.getByRole('tab', { name: 'Scheduling' }));

    const autoCard = screen.getByRole('radio', { name: /auto-schedule/i });
    await user.click(autoCard);

    // Confirmation dialog opens
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByRole('heading', { level: 2, name: 'Switch to Auto-schedule?' })).toBeInTheDocument();

    // Cancel preserves previous mode (Suggest only)
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /suggest only/i })).toHaveAttribute('aria-checked', 'true');

    // Open again and click Switch
    await user.click(autoCard);
    await user.click(screen.getByRole('button', { name: 'Switch' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('radio', { name: /auto-schedule/i })).toHaveAttribute('aria-checked', 'true');
  });

  it('supports simulation states ?state=loading and ?state=error', () => {
    const { unmount } = renderSettingsApp(['/settings?state=loading']);
    expect(screen.getByRole('status', { name: 'Loading settings...' })).toBeInTheDocument();
    unmount();

    renderSettingsApp(['/settings?state=error']);
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Failed to load settings')).toBeInTheDocument();
  });
});
