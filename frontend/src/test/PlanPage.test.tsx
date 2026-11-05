import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@radix-ui/react-tooltip';
import { PlanPage } from '../pages/metis/PlanPage';
import { HomePage } from '../pages/metis/HomePage';
import { planStoreActions } from '../data/store';

function renderPlanPage(initialEntries = ['/plan']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <TooltipProvider>
        <PlanPage />
      </TooltipProvider>
    </MemoryRouter>
  );
}

describe('PlanPage Component Interactions & Store Sync', () => {
  beforeEach(() => {
    window.history.replaceState({}, '', '/plan');
    planStoreActions.resetStore();
  });

  it('renders initial plan screen with timeline, capacity hero 7h 23m, and rebalance proposal', () => {
    renderPlanPage();

    // 1. Single H1
    expect(screen.getByRole('heading', { level: 1, name: 'Plan' })).toBeInTheDocument();

    // 2. Main Timeline Card & blocks
    expect(screen.getByRole('heading', { level: 2, name: "Today's schedule" })).toBeInTheDocument();
    expect(screen.getByText('Morning Focus')).toBeInTheDocument();
    expect(screen.getByText('Lunch')).toBeInTheDocument();
    expect(screen.getByText('Break')).toBeInTheDocument();
    expect(screen.getByText('Review & Sync')).toBeInTheDocument();
    expect(screen.getByText('#482 Sprint')).toBeInTheDocument();
    expect(screen.getByText('Model Review')).toBeInTheDocument();

    // 3. Capacity Side Card
    expect(screen.getByText('7h 23m')).toBeInTheDocument();
    expect(screen.getByText('7h 23m planned · 6h focus target')).toBeInTheDocument();
    expect(screen.getByText('1h 23m over')).toBeInTheDocument();

    // 4. Rebalance Proposal Box
    expect(screen.getByText(/rebalance today/i)).toBeInTheDocument();
    expect(screen.getByText('Move Model Review to Fri, Oct 25, 10:45 AM.')).toBeInTheDocument();
    expect(screen.getByText('Brings today to 5h 38m, and tomorrow stays under target.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /accept/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /dismiss/i })).toBeInTheDocument();
  });

  it('handles "Accept": moves block off today, updates hero to 5h 38m, and clears proposal', async () => {
    const user = userEvent.setup();
    renderPlanPage();

    const acceptBtn = screen.getByRole('button', { name: /accept/i });
    await user.click(acceptBtn);

    // 1. Capacity hero updates to 5h 38m
    expect(screen.getByText('5h 38m')).toBeInTheDocument();
    expect(screen.getByText('5h 38m planned · 6h focus target')).toBeInTheDocument();
    expect(screen.getByText('On target')).toBeInTheDocument();

    // 2. Rebalance proposal card is dismissed
    expect(screen.queryByText(/rebalance today/i)).not.toBeInTheDocument();

    // 3. Model Review block is moved off today's vertical timeline
    const timelineList = screen.getByRole('list', { name: /timeline schedule blocks/i });
    expect(within(timelineList).queryByText('Model Review')).not.toBeInTheDocument();
  });

  it('handles "Dismiss": dismisses proposal card while retaining capacity hero 7h 23m', async () => {
    const user = userEvent.setup();
    renderPlanPage();

    const dismissBtn = screen.getByRole('button', { name: /dismiss/i });
    await user.click(dismissBtn);

    // Proposal dismissed
    expect(screen.queryByText(/rebalance today/i)).not.toBeInTheDocument();

    // Still over target
    expect(screen.getByText('7h 23m')).toBeInTheDocument();
    expect(screen.getByText('1h 23m over')).toBeInTheDocument();
  });

  it('synchronizes between Home and Plan: accepting move on Home updates Plan', async () => {
    const user = userEvent.setup();

    // 1. First render Home
    const { unmount } = render(
      <MemoryRouter initialEntries={['/']}>
        <TooltipProvider>
          <HomePage />
        </TooltipProvider>
      </MemoryRouter>
    );

    // On Home, click "Accept move"
    const acceptMoveBtn = screen.getByRole('button', { name: /accept move/i });
    await user.click(acceptMoveBtn);

    unmount();

    // 2. Now render Plan
    renderPlanPage(['/plan']);

    // Plan should immediately display the updated state from the shared store
    expect(screen.getByText('5h 38m')).toBeInTheDocument();
    expect(screen.getByText('5h 38m planned · 6h focus target')).toBeInTheDocument();

    const timelineList = screen.getByRole('list', { name: /timeline schedule blocks/i });
    expect(within(timelineList).queryByText('Model Review')).not.toBeInTheDocument();
  });

  it('renders simulation states for ?state=loading, ?state=empty, ?state=error', () => {
    // 1. Loading
    window.history.replaceState({}, '', '/plan?state=loading');
    const { unmount: unmountLoading } = renderPlanPage(['/plan?state=loading']);
    expect(screen.getByText(/loading schedule and focus capacity/i)).toBeInTheDocument();
    unmountLoading();

    // 2. Empty
    window.history.replaceState({}, '', '/plan?state=empty');
    const { unmount: unmountEmpty } = renderPlanPage(['/plan?state=empty']);
    expect(screen.getByText(/no tasks planned/i)).toBeInTheDocument();
    unmountEmpty();

    // 3. Error
    window.history.replaceState({}, '', '/plan?state=error');
    const { unmount: unmountError } = renderPlanPage(['/plan?state=error']);
    expect(screen.getByText(/unable to load plan/i)).toBeInTheDocument();
    unmountError();
  });
});
