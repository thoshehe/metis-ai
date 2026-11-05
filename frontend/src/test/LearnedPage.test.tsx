import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { LearnedPage } from '../pages/metis/LearnedPage';
import { StatsPage } from '../pages/metis/StatsPage';
import { NewTaskPage } from '../pages/metis/NewTaskPage';
import { planStoreActions } from '../data/store';

function renderLearnedPage(initialEntries = ['/learned']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/learned" element={<LearnedPage />} />
        <Route path="/stats" element={<StatsPage />} />
        <Route path="/new-task" element={<NewTaskPage />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('LearnedPage Component Interactions, Store Reactivity & Accessibility', () => {
  beforeEach(() => {
    planStoreActions.resetStore();
    window.history.replaceState({}, '', '/learned');
  });

  it('renders "What Metis learned" screen with H1, subtitle, 4 rows in ONE card, and footnote', () => {
    renderLearnedPage();

    // 1. Single H1 & subtitle
    expect(screen.getByRole('heading', { level: 1, name: 'What Metis learned' })).toBeInTheDocument();
    expect(
      screen.getByText("Metis uses these when it suggests time slots. Turn off anything that's wrong.")
    ).toBeInTheDocument();

    // 2. Semantic list
    const list = screen.getByRole('list', { name: 'Learned signals' });
    expect(list).toBeInTheDocument();

    // 3. Four rows with derived sentences and evidence lines
    expect(screen.getByText('Your tasks run about 8% over your estimates.')).toBeInTheDocument();
    expect(screen.getByText('High evidence · 26 tasks')).toBeInTheDocument();

    expect(screen.getByText('You finish most blocks scheduled before 5 PM.')).toBeInTheDocument();
    expect(screen.getByText('High evidence · 24 of 26 blocks')).toBeInTheDocument();

    expect(screen.getByText('You start most blocks on time.')).toBeInTheDocument();
    expect(screen.getByText('High evidence · 23 of 28 blocks')).toBeInTheDocument();

    expect(screen.getByText('Evening work: still learning.')).toBeInTheDocument();
    expect(screen.getByText('Needs 1 more block')).toBeInTheDocument();

    // 4. Quiet footnote
    expect(screen.getByText('Metis keeps learning as you complete tasks.')).toBeInTheDocument();

    // 5. Switches: 3 active On switches, 1 disabled Off switch
    const switches = screen.getAllByRole('switch');
    expect(switches).toHaveLength(4);

    expect(switches[0]).toHaveAttribute('aria-checked', 'true');
    expect(switches[1]).toHaveAttribute('aria-checked', 'true');
    expect(switches[2]).toHaveAttribute('aria-checked', 'true');
    expect(switches[3]).toHaveAttribute('aria-checked', 'false');
    expect(switches[3]).toBeDisabled();
    expect(switches[3]).toHaveAttribute('aria-disabled', 'true');
  });

  it('toggling signal 1 off makes calibration factor 1.0, updating Stats insight card and New Task adjusted estimate', async () => {
    const user = userEvent.setup();
    const { unmount } = renderLearnedPage();

    const switches = screen.getAllByRole('switch');
    const calibSwitch = switches[0];
    expect(calibSwitch).toHaveAttribute('aria-checked', 'true');

    // Toggle Signal 1 off
    await user.click(calibSwitch);
    expect(calibSwitch).toHaveAttribute('aria-checked', 'false');

    unmount();

    // 1. Check Stats Page: insight card now reads "Metis is not adjusting your estimates." with link kept
    const statsRender = renderLearnedPage(['/stats']);
    expect(screen.getByText('Metis is not adjusting your estimates.')).toBeInTheDocument();
    expect(screen.getByText('See what Metis learned →')).toBeInTheDocument();
    statsRender.unmount();

    // 2. Check New Task Page: unadjusted estimate is displayed (90m estimate = 1h 30m)
    const taskRender = renderLearnedPage(['/new-task']);
    expect(screen.getAllByText('1h 30m').length).toBeGreaterThanOrEqual(2); // Estimate and Adjusted both 1h 30m
    expect(screen.queryByText('1h 37m')).not.toBeInTheDocument(); // 8% overage is absent
    taskRender.unmount();

    // 3. Toggle Signal 1 back on restores 8%
    const learnedRender = renderLearnedPage(['/learned']);
    const calibSwitchReopened = screen.getAllByRole('switch')[0];
    expect(calibSwitchReopened).toHaveAttribute('aria-checked', 'false');

    await user.click(calibSwitchReopened);
    expect(calibSwitchReopened).toHaveAttribute('aria-checked', 'true');
    learnedRender.unmount();

    // Verify Stats restores 8% headline
    const statsRestored = renderLearnedPage(['/stats']);
    expect(
      screen.getByText('Your tasks run about 8% longer than you estimate.')
    ).toBeInTheDocument();
    statsRestored.unmount();

    // Verify New Task restores 8% adjusted estimate (1h 37m)
    const taskRestored = renderLearnedPage(['/new-task']);
    expect(screen.getAllByText('1h 37m').length).toBeGreaterThanOrEqual(1);
    taskRestored.unmount();
  });

  it('disabled row (evening work) ignores click and keyboard interactions', async () => {
    const user = userEvent.setup();
    renderLearnedPage();

    const disabledSwitch = screen.getAllByRole('switch')[3];
    expect(disabledSwitch).toBeDisabled();
    expect(disabledSwitch).toHaveAttribute('aria-checked', 'false');

    // Attempt click
    await user.click(disabledSwitch);
    expect(disabledSwitch).toHaveAttribute('aria-checked', 'false');

    // Attempt keyboard interaction
    disabledSwitch.focus();
    await user.keyboard('{Enter}');
    expect(disabledSwitch).toHaveAttribute('aria-checked', 'false');
    await user.keyboard(' ');
    expect(disabledSwitch).toHaveAttribute('aria-checked', 'false');
  });

  it('renders loading state via ?state=loading', () => {
    window.history.replaceState({}, '', '/learned?state=loading');
    renderLearnedPage(['/learned?state=loading']);

    expect(screen.getByRole('status', { name: 'Loading what Metis learned...' })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Learned signals' })).not.toBeInTheDocument();
  });

  it('renders empty state via ?state=empty with no button in the empty state card', () => {
    window.history.replaceState({}, '', '/learned?state=empty');
    renderLearnedPage(['/learned?state=empty']);

    expect(screen.getByText('Nothing learned yet')).toBeInTheDocument();
    expect(
      screen.getByText('Complete a few tasks and Metis will start learning.')
    ).toBeInTheDocument();

    const emptyContainer = screen.getByText('Nothing learned yet').closest('.border');
    expect(emptyContainer?.querySelector('button')).toBeNull();
  });

  it('renders error state via ?state=error', () => {
    window.history.replaceState({}, '', '/learned?state=error');
    renderLearnedPage(['/learned?state=error']);

    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(screen.getByText('Failed to load learned signals')).toBeInTheDocument();
  });
});
