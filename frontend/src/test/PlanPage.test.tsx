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

  it('renders initial plan screen with timeline, capacity hero 7h 53m, and rebalance proposal', () => {
    renderPlanPage();

    // 1. Single H1
    expect(screen.getByRole('heading', { level: 1, name: 'Plan' })).toBeInTheDocument();

    // 2. Initial At-risk banner
    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent("Today's plan runs 1h 53m past your 6h focus target.");

    // 3. Main Timeline Card & blocks
    expect(screen.getByRole('heading', { level: 2, name: "Today's schedule" })).toBeInTheDocument();
    expect(screen.getByText('Morning Focus')).toBeInTheDocument();
    expect(screen.getByText('Lunch')).toBeInTheDocument();
    expect(screen.getByText('#482 Sprint')).toBeInTheDocument();
    expect(screen.getAllByText('Model Review').length).toBeGreaterThanOrEqual(1);

    // 4. Capacity Side Card
    expect(screen.getByText('7h 53m')).toBeInTheDocument();
    expect(screen.getByText(/of 6h focus target logged today/i)).toBeInTheDocument();
    expect(screen.getByText(/remaining focus today/i)).toBeInTheDocument();
    expect(screen.getByText(/1h 53m over/i)).toBeInTheDocument();

    // 5. Rebalance Proposal Box
    expect(screen.getByText(/rebalance today/i)).toBeInTheDocument();
    expect(screen.getByText('Move Model Review to Fri, Oct 25, 9:30 AM')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /accept/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /dismiss/i })).toBeInTheDocument();
  });

  it('handles "Accept": moves block off today, updates hero to 6h 08m, banner fits tolerance, and clears proposal', async () => {
    const user = userEvent.setup();
    renderPlanPage();

    const acceptBtn = screen.getByRole('button', { name: /accept/i });
    await user.click(acceptBtn);

    // 1. Banner transitions to fits tolerance copy
    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent('Today fits your plan: 6h 08m of 6h target.');

    // 2. Capacity hero updates to 6h 08m
    expect(screen.getByText('6h 08m')).toBeInTheDocument();

    // 3. Rebalance proposal card is dismissed
    expect(screen.queryByText(/rebalance today/i)).not.toBeInTheDocument();

    // 4. Model Review block is moved off today's vertical timeline
    const timelineList = screen.getByRole('list', { name: /timeline schedule blocks/i });
    expect(within(timelineList).queryByText('Model Review')).not.toBeInTheDocument();
  });

  it('handles "Dismiss": dismisses proposal card while retaining at-risk state', async () => {
    const user = userEvent.setup();
    renderPlanPage();

    const dismissBtn = screen.getByRole('button', { name: /dismiss/i });
    await user.click(dismissBtn);

    // Proposal dismissed
    expect(screen.queryByText(/rebalance today/i)).not.toBeInTheDocument();

    // Still at risk
    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent("Today's plan runs 1h 53m past your 6h focus target.");
    expect(screen.getByText('7h 53m')).toBeInTheDocument();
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
    const banner = screen.getByRole('status');
    expect(banner).toHaveTextContent('Today fits your plan: 6h 08m of 6h target.');
    expect(screen.getByText('6h 08m')).toBeInTheDocument();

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
