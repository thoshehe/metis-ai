import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { render, screen, within, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { api } from '../lib/api';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@radix-ui/react-tooltip';
import { GoalsPage } from '../pages/metis/GoalsPage';

function renderGoalsPage(initialEntries = ['/goals'], live = false) {
  const client = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity } } });
  client.setQueryData(['auth', 'me'], live ? { id: 'account', name: 'Pat', timezone: 'UTC' } : null);
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={initialEntries}>
        <TooltipProvider>
          <GoalsPage />
        </TooltipProvider>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('GoalsPage Component Interactions & Accessibility', () => {
  beforeEach(() => {
    vi.stubEnv('VITE_METIS_PREVIEW', 'true');
    window.history.replaceState({}, '', '/goals');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('retries a failed live list and renders missing values without a verdict or percentage', async () => {
    const get = vi.spyOn(api, 'get').mockRejectedValueOnce(new Error('Unauthorized'))
      .mockResolvedValueOnce([{ id: 'exam', userId: 'account', title: 'Study for finals', targetDate: null, tasks: [] }]);
    renderGoalsPage(['/goals'], true);
    expect(screen.getByText('Loading goals...')).toBeInTheDocument();
    expect(await screen.findByText('Unable to load goals')).toBeInTheDocument();
    expect(screen.queryByText('No goals yet')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /retry/i }));
    expect(await screen.findByRole('heading', { name: 'Study for finals' })).toBeInTheDocument();
    for (const label of ['No target date', 'No tasks yet', 'Estimated work unavailable', 'Capacity not assessed']) {
      expect(screen.getByText(label)).toBeInTheDocument();
    }
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(get.mock.calls).toEqual([['/goals'], ['/goals']]);
  });

  it('renders goals screen with title, subtitle, + New goal button, and 3 goal cards', () => {
    renderGoalsPage();

    // 1. Single H1 & Subtitle
    expect(screen.getByRole('heading', { level: 1, name: 'Goals' })).toBeInTheDocument();
    expect(
      screen.getByText('Metis checks each goal against your real capacity.')
    ).toBeInTheDocument();

    // 2. Top-right "+ New goal" button linking to /goals/new
    const newGoalBtn = screen.getByRole('link', { name: '+ New goal' });
    expect(newGoalBtn).toBeInTheDocument();
    expect(newGoalBtn).toHaveAttribute('href', '/goals/new');

    // 3. Goals List (<ul role="list" aria-label="Goals">)
    const goalsList = screen.getByRole('list', { name: 'Goals' });
    const cards = within(goalsList).getAllByRole('listitem');
    expect(cards).toHaveLength(3);

    // Goal 1: "Publish the evaluation paper"
    const card1 = cards[0];
    expect(within(card1).getByRole('heading', { level: 2, name: 'Publish the evaluation paper' })).toBeInTheDocument();
    expect(within(card1).getByText('Due Dec 13')).toBeInTheDocument();
    expect(within(card1).getByText('40%')).toBeInTheDocument();
    expect(within(card1).getByText('Realistic')).toBeInTheDocument();
    expect(within(card1).getByText('Needs 5h 02m a week; you have room for 20h.')).toBeInTheDocument();

    // Goal 2: "Ship Metis v1 beta"
    const card2 = cards[1];
    expect(within(card2).getByRole('heading', { level: 2, name: 'Ship Metis v1 beta' })).toBeInTheDocument();
    expect(within(card2).getByText('Due Nov 29')).toBeInTheDocument();
    expect(within(card2).getByText('25%')).toBeInTheDocument();
    expect(within(card2).getByText('At risk')).toBeInTheDocument();
    expect(within(card2).getByText('Needs 11h 40m a week; you have room for 14h 58m.')).toBeInTheDocument();

    // Goal 3: "Learn Rust basics"
    const card3 = cards[2];
    expect(within(card3).getByRole('heading', { level: 2, name: 'Learn Rust basics' })).toBeInTheDocument();
    expect(within(card3).getByText('Due Nov 8')).toBeInTheDocument();
    expect(within(card3).getByText('10%')).toBeInTheDocument();
    expect(within(card3).getByText('Not realistic as set')).toBeInTheDocument();
    expect(within(card3).getByText('Needs 10h 05m a week; you have room for 3h 18m.')).toBeInTheDocument();
  });

  it('provides accessible progress bar descriptions and never relies on color alone', () => {
    renderGoalsPage();

    const goalsList = screen.getByRole('list', { name: 'Goals' });
    const cards = within(goalsList).getAllByRole('listitem');

    // Progress bar aria-labels
    expect(within(cards[0]).getByRole('progressbar', { name: 'Publish the evaluation paper progress: 40%' })).toBeInTheDocument();
    expect(within(cards[1]).getByRole('progressbar', { name: 'Ship Metis v1 beta progress: 25%' })).toBeInTheDocument();
    expect(within(cards[2]).getByRole('progressbar', { name: 'Learn Rust basics progress: 10%' })).toBeInTheDocument();

    // Verdicts are visible text accompanied by distinct geometric marks (dot, triangle, hatch)
    expect(within(cards[0]).getByText('Realistic')).toBeInTheDocument();
    expect(within(cards[1]).getByText('At risk')).toBeInTheDocument();
    expect(within(cards[2]).getByText('Not realistic as set')).toBeInTheDocument();
  });

  it('renders dev simulation states for ?state=loading, ?state=empty, and ?state=error', () => {
    // 1. Loading State
    window.history.replaceState({}, '', '/goals?state=loading');
    const { unmount: unmountLoading } = renderGoalsPage(['/goals?state=loading']);
    expect(screen.getByText(/loading goals/i)).toBeInTheDocument();
    unmountLoading();

    // 2. Empty State (offers "+ New goal" as its only action; no second button)
    window.history.replaceState({}, '', '/goals?state=empty');
    const { unmount: unmountEmpty } = renderGoalsPage(['/goals?state=empty']);
    expect(screen.getByText('No goals yet')).toBeInTheDocument();
    expect(
      screen.getByText('Your saved goals will appear here.')
    ).toBeInTheDocument();
    const emptyActionButtons = screen.getAllByRole('button', { name: '+ New goal' });
    expect(emptyActionButtons).toHaveLength(1);
    unmountEmpty();

    // 3. Error State
    window.history.replaceState({}, '', '/goals?state=error');
    const { unmount: unmountError } = renderGoalsPage(['/goals?state=error']);
    expect(screen.getByText('Unable to load goals')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /retry/i })).toBeInTheDocument();
    unmountError();
  });
});
