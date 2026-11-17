import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { ChatPage } from '../pages/metis/ChatPage';
import { planStoreActions } from '../data/store';

function renderChatPage(initialEntries = ['/chat']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/chat" element={<ChatPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('ChatPage Component Interactions & Accessibility', () => {
  beforeEach(() => {
    planStoreActions.resetStore();
    window.history.replaceState({}, '', '/chat');
  });

  it('renders initial AI chat screen with seeded question, calculated box, and shortfall verdict', () => {
    renderChatPage();

    // 1. Single H1 & subtitle
    expect(screen.getByRole('heading', { level: 1, name: 'AI Chat' })).toBeInTheDocument();
    expect(
      screen.getByText('Plan-aware assistant that checks fit and proposes schedule openings.')
    ).toBeInTheDocument();

    // 2. Semantic live log container
    const log = screen.getByRole('log');
    expect(log).toHaveAttribute('aria-live', 'polite');

    // 3. Seeded user question
    expect(within(log).getByText('Can I fit a new 3-hour task this week?')).toBeInTheDocument();

    // 4. Assistant verdict line
    expect(within(log).getByText('Not without moving something.')).toBeInTheDocument();

    // 5. Bordered Calculated box metrics
    expect(within(log).getByText('Free focus time left this week')).toBeInTheDocument();
    expect(within(log).getByText('1h 52m')).toBeInTheDocument();
    expect(within(log).getByText('Task, adjusted for your 8% drift')).toBeInTheDocument();
    expect(within(log).getByText('3h 14m')).toBeInTheDocument();
    expect(within(log).getByText('Short by')).toBeInTheDocument();
    expect(within(log).getByText('1h 22m')).toBeInTheDocument();

    // 6. Slot sentence
    expect(
      within(log).getByText('The earliest opening that fits it is Monday, Oct 28, 9:00 AM-12:14 PM.')
    ).toBeInTheDocument();

    // 7. Action buttons
    expect(screen.getByRole('button', { name: 'Schedule for Monday' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reduce to 1h 34m instead' })).toBeInTheDocument();

    // 8. Pinned input bar
    const input = screen.getByLabelText('Ask a question about your plan');
    expect(input).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send' })).toBeInTheDocument();
  });

  it('handles "Schedule for Monday" button: confirms and removes action buttons', async () => {
    const user = userEvent.setup();
    renderChatPage();

    const scheduleBtn = screen.getByRole('button', { name: 'Schedule for Monday' });
    await user.click(scheduleBtn);

    // Confirmation message shown
    expect(
      screen.getByText('Task scheduled for Monday, Oct 28, 9:00 AM.')
    ).toBeInTheDocument();

    // Buttons are removed
    expect(screen.queryByRole('button', { name: 'Schedule for Monday' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Reduce to 1h 34m instead' })).not.toBeInTheDocument();
  });

  it('handles "Reduce to 1h 34m instead": appends user message and assistant fit reply (Fri 10:45 AM before move)', async () => {
    const user = userEvent.setup();
    renderChatPage();

    const reduceBtn = screen.getByRole('button', { name: 'Reduce to 1h 34m instead' });
    await user.click(reduceBtn);

    const log = screen.getByRole('log');

    // User follow-up message appended
    expect(within(log).getByText('Reduce to 1h 34m')).toBeInTheDocument();

    // Assistant response with fit verdict
    expect(within(log).getByText('Yes, that fits this week.')).toBeInTheDocument();

    // Calculated metrics for reduced duration (94 min * 1.08 = 102m -> 1h 42m, leaving 10m spare)
    expect(within(log).getByText('Spare focus time')).toBeInTheDocument();
    expect(within(log).getByText('10m')).toBeInTheDocument();
    expect(within(log).getByText('1h 42m')).toBeInTheDocument();

    // Slot sentence for Friday morning before Accept move
    expect(
      within(log).getByText('The earliest opening that fits it is Fri, Oct 25, 10:45 AM-12:27 PM.')
    ).toBeInTheDocument();

    // "Schedule it" button
    const scheduleItBtn = screen.getByRole('button', { name: 'Schedule it' });
    expect(scheduleItBtn).toBeInTheDocument();

    // Clicking "Schedule it" confirms and removes button
    await user.click(scheduleItBtn);
    expect(screen.getByText('Task scheduled for Fri, Oct 25, 1:30 PM.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Schedule it' })).not.toBeInTheDocument();
  });

  it('recomputes reduced task slot after Accept move on Home: lands Fri 1:30 PM-3:12 PM', async () => {
    const user = userEvent.setup();
    // Accept move on Home first
    planStoreActions.acceptMove();

    renderChatPage();

    const reduceBtn = screen.getByRole('button', { name: 'Reduce to 1h 34m instead' });
    await user.click(reduceBtn);

    const log = screen.getByRole('log');

    // Model Review now occupies 10:45 AM-12:30 PM; afternoon slot opens at 1:30 PM
    expect(
      within(log).getByText('The earliest opening that fits it is Fri, Oct 25, 1:30 PM-3:12 PM.')
    ).toBeInTheDocument();
  });

  it('respects Signal 1 toggle (when drift is off, shows unadjusted values)', () => {
    // Turn off Signal 1
    planStoreActions.toggleLearnedSignal('calibration');
    renderChatPage();

    const log = screen.getByRole('log');

    // Label is now "Task, unadjusted"
    expect(within(log).getByText('Task, unadjusted')).toBeInTheDocument();
    expect(within(log).getByText('3h 00m')).toBeInTheDocument();
    expect(within(log).getByText('Short by')).toBeInTheDocument();
    expect(within(log).getByText('1h 08m')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reduce to 1h 42m instead' })).toBeInTheDocument();
  });

  it('handles user input submission for a valid duration question', async () => {
    const user = userEvent.setup();
    renderChatPage();

    const input = screen.getByLabelText('Ask a question about your plan');
    const sendBtn = screen.getByRole('button', { name: 'Send' });

    await user.type(input, 'Can I fit a 1-hour task this week?');
    await user.click(sendBtn);

    const log = screen.getByRole('log');
    expect(within(log).getByText('Can I fit a 1-hour task this week?')).toBeInTheDocument();

    // 60 min * 1.08 = 65 min; 65 <= 112 -> fits!
    expect(within(log).getByText('Yes, that fits this week.')).toBeInTheDocument();
  });

  it('handles user input submission for an unrecognized query with fallback message', async () => {
    const user = userEvent.setup();
    renderChatPage();

    const input = screen.getByLabelText('Ask a question about your plan');
    const sendBtn = screen.getByRole('button', { name: 'Send' });

    await user.type(input, 'Hello, how does this work?');
    await user.click(sendBtn);

    const log = screen.getByRole('log');
    expect(within(log).getByText('Hello, how does this work?')).toBeInTheDocument();
    expect(
      within(log).getByText(
        'I can check whether a task of a given length fits this week, for example: Can I fit a 2-hour task this week?'
      )
    ).toBeInTheDocument();
  });

  it('in manual mode, hides proposed actions while keeping verdict and metrics; switching back restores them', () => {
    // 1. Initial state (suggest mode): buttons are present
    renderChatPage();
    expect(screen.getByRole('button', { name: 'Schedule for Monday' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reduce to/i })).toBeInTheDocument();

    // 2. Switch to manual mode
    act(() => {
      planStoreActions.setAutonomyMode('manual');
    });

    // Action buttons are hidden
    expect(screen.queryByRole('button', { name: 'Schedule for Monday' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /reduce to/i })).not.toBeInTheDocument();

    // Verdict, calculated box, and slot sentence remain visible
    expect(screen.getByText('Not without moving something.')).toBeInTheDocument();
    expect(screen.getByText('Free focus time left this week')).toBeInTheDocument();
    expect(
      screen.getByText('The earliest opening that fits it is Monday, Oct 28, 9:00 AM-12:14 PM.')
    ).toBeInTheDocument();

    // 3. Switch back to suggest mode
    act(() => {
      planStoreActions.setAutonomyMode('suggest');
    });

    // Action buttons are restored
    expect(screen.getByRole('button', { name: 'Schedule for Monday' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reduce to/i })).toBeInTheDocument();
  });

  it('renders simulation states: ?state=loading, ?state=empty, ?state=error', () => {
    // Loading
    window.history.replaceState({}, '', '/chat?state=loading');
    const { unmount: unmountLoading } = renderChatPage(['/chat?state=loading']);
    expect(screen.getByText('Loading conversation...')).toBeInTheDocument();
    unmountLoading();

    // Empty
    window.history.replaceState({}, '', '/chat?state=empty');
    const { unmount: unmountEmpty } = renderChatPage(['/chat?state=empty']);
    expect(
      screen.getByText('No messages yet. Ask whether a task fits this week to get started.')
    ).toBeInTheDocument();
    unmountEmpty();

    // Error
    window.history.replaceState({}, '', '/chat?state=error');
    renderChatPage(['/chat?state=error']);
    expect(screen.getByText('Failed to load chat')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  });
});
