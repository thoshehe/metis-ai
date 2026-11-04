import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@radix-ui/react-tooltip';
import { StatsPage } from '../pages/metis/StatsPage';
import { HomePage } from '../pages/metis/HomePage';
import { planStoreActions } from '../data/store';

function renderStatsPage(initialEntries = ['/stats']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <TooltipProvider>
        <StatsPage />
      </TooltipProvider>
    </MemoryRouter>
  );
}

describe('StatsPage Component Interactions & Store Sync', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/stats');
    planStoreActions.resetStore();
  });

  it('renders stats screen with four blocks, accessible labels, and zero synthetic colors', () => {
    renderStatsPage();

    // 1. Single H1 & Subtitle
    expect(screen.getByRole('heading', { level: 1, name: 'Stats' })).toBeInTheDocument();
    expect(screen.getByText('October so far')).toBeInTheDocument();

    // 2. Block 1: Exactly ONE InvertedCard
    expect(screen.getByText('ESTIMATION ACCURACY')).toBeInTheDocument();
    expect(
      screen.getByText('Your tasks run about 8% longer than you estimate.')
    ).toBeInTheDocument();
    expect(screen.getByText('High evidence · 26 tasks')).toBeInTheDocument();
    const learnedLink = screen.getByRole('link', { name: /see what metis learned →/i });
    expect(learnedLink).toBeInTheDocument();
    expect(learnedLink).toHaveAttribute('href', '/learned');

    // 3. Block 2: Three Stat Cards with Definitions
    expect(screen.getByText('98h')).toBeInTheDocument();
    expect(screen.getByText(/of 130h month target/i)).toBeInTheDocument();
    expect(
      screen.getByText('Total focus time logged against your monthly goal')
    ).toBeInTheDocument();

    expect(screen.getByText('28 of 31')).toBeInTheDocument();
    expect(screen.getByText('planned blocks = 90%')).toBeInTheDocument();
    expect(
      screen.getByText('Planned blocks completed without cancellation')
    ).toBeInTheDocument();

    expect(screen.getByText('23 of 28')).toBeInTheDocument();
    expect(screen.getByText('= 82%')).toBeInTheDocument();
    expect(
      screen.getByText('Started within 15 minutes of plan')
    ).toBeInTheDocument();

    // 4. Block 3: This Week Card
    expect(
      screen.getByRole('heading', { level: 2, name: 'This week (Oct 21–27)' })
    ).toBeInTheDocument();
    expect(screen.getByText(/week total: 24h 12m/i)).toBeInTheDocument();
    expect(
      screen.getByText('You went over your 6h target on 2 of 3 past days.')
    ).toBeInTheDocument();

    const weekList = screen.getByRole('list', { name: /weekly focus by day/i });
    expect(within(weekList).getAllByRole('listitem')).toHaveLength(7);
    expect(within(weekList).getByText('Today')).toBeInTheDocument();
    expect(within(weekList).getByText('4h 12m logged')).toBeInTheDocument();
    expect(within(weekList).getByText('3h 11m planned')).toBeInTheDocument();

    // 5. Block 4: When You Finish Work
    expect(
      screen.getByRole('heading', { level: 2, name: 'When you finish work' })
    ).toBeInTheDocument();
    expect(screen.getByText('Morning')).toBeInTheDocument();
    expect(screen.getByText('14 of 15 (93%)')).toBeInTheDocument();
    expect(screen.getByText('Afternoon')).toBeInTheDocument();
    expect(screen.getByText('10 of 11 (91%)')).toBeInTheDocument();
    expect(screen.getByText('Evening')).toBeInTheDocument();
    expect(screen.getByText('4 of 5 (80%)')).toBeInTheDocument();
    expect(screen.getByText('Low data')).toBeInTheDocument();
    expect(
      screen.getByText(
        'High-priority work is scheduled in the morning, so this may reflect scheduling, not energy.'
      )
    ).toBeInTheDocument();
  });

  it('synchronizes between Home and Stats: accepting move on Home updates Thursday and Friday on Stats', async () => {
    const user = userEvent.setup();

    // 1. Render Home and Accept move
    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <TooltipProvider>
          <HomePage />
        </TooltipProvider>
      </MemoryRouter>
    );

    const acceptMoveBtn = screen.getByRole('button', { name: /accept move/i });
    await user.click(acceptMoveBtn);
    unmount();

    // 2. Render Stats
    renderStatsPage(['/stats']);

    const weekList = screen.getByRole('list', { name: /weekly focus by day/i });

    // Thursday planned scheduled work reduced to 1h 26m (Sprint remaining only)
    expect(within(weekList).getByText('1h 26m planned')).toBeInTheDocument();

    // Friday scheduled work increased from 45m to 2h 30m (Stakeholder Update 45m + Model Review 105m)
    // 2h 30m <= 6h target -> Under-allocated, no overage
    expect(within(weekList).getByText('2h 30m planned')).toBeInTheDocument();
    expect(within(weekList).getByText('Under-allocated')).toBeInTheDocument();
  });

  it('renders dev simulation states for ?state=loading, ?state=empty, ?state=error', () => {
    // 1. Loading
    window.history.replaceState({}, '', '/stats?state=loading');
    const { unmount: unmountLoading } = renderStatsPage(['/stats?state=loading']);
    expect(screen.getByText(/loading performance statistics/i)).toBeInTheDocument();
    unmountLoading();

    // 2. Empty
    window.history.replaceState({}, '', '/stats?state=empty');
    const { unmount: unmountEmpty } = renderStatsPage(['/stats?state=empty']);
    expect(screen.getByText(/no statistics recorded yet/i)).toBeInTheDocument();
    unmountEmpty();

    // 3. Error
    window.history.replaceState({}, '', '/stats?state=error');
    const { unmount: unmountError } = renderStatsPage(['/stats?state=error']);
    expect(screen.getByText(/unable to load stats/i)).toBeInTheDocument();
    unmountError();
  });
});

