import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@radix-ui/react-tooltip';
import { HomePage } from '../pages/metis/HomePage';
import { planStoreActions } from '../data/store';

function renderHomePage() {
  return render(
    <MemoryRouter>
      <TooltipProvider>
        <HomePage />
      </TooltipProvider>
    </MemoryRouter>
  );
}

describe('HomePage Component Interactions', () => {
  beforeEach(() => {
    // Reset window location search if any and reset shared store
    window.history.replaceState({}, '', '/');
    planStoreActions.resetStore();
  });

  it('renders initial dashboard with at-risk banner and suggested step', () => {
    renderHomePage();

    // 1. Single H1
    expect(screen.getByRole('heading', { level: 1, name: /good afternoon, alex/i })).toBeInTheDocument();

    // 2. Initial At-risk banner
    const statusBanner = screen.getByRole('status');
    expect(statusBanner).toHaveTextContent("Today's plan runs 1h 23m past your 6h focus target.");

    // 3. Now Card
    expect(screen.getByRole('heading', { level: 2, name: 'AI Research Sprint' })).toBeInTheDocument();
    expect(screen.getByText(/#482 · Metis Core/i)).toBeInTheDocument();

    // 4. Today Card
    expect(screen.getByText('4h 12m')).toBeInTheDocument();
    expect(screen.getByText('of 6h focus target')).toBeInTheDocument();

    // 5. Suggested next step card
    expect(screen.getByText('Move Model Review to Fri, Oct 25, 10:45 AM.')).toBeInTheDocument();
    expect(screen.getByText('Brings today to 5h 38m, and tomorrow stays under target.')).toBeInTheDocument();
  });

  it('handles "Accept move": updates banner to fits tolerance and clears suggestion', async () => {
    const user = userEvent.setup();
    renderHomePage();

    const acceptBtn = screen.getByRole('button', { name: /accept move/i });
    await user.click(acceptBtn);

    // Banner should transition to within-tolerance copy
    const statusBanner = screen.getByRole('status');
    expect(statusBanner).toHaveTextContent('Today fits your plan: 5h 38m of 6h target.');

    // Suggestion card should be dismissed
    expect(screen.queryByText('SUGGESTED NEXT STEP')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /accept move/i })).not.toBeInTheDocument();
  });

  it('handles "Keep as is": dismisses suggestion card while retaining at-risk banner', async () => {
    const user = userEvent.setup();
    renderHomePage();

    const keepBtn = screen.getByRole('button', { name: /keep as is/i });
    await user.click(keepBtn);

    // Suggestion card should be dismissed
    expect(screen.queryByText('SUGGESTED NEXT STEP')).not.toBeInTheDocument();

    // Banner remains at risk
    const statusBanner = screen.getByRole('status');
    expect(statusBanner).toHaveTextContent("Today's plan runs 1h 23m past your 6h focus target.");
  });

  it('handles "Mark complete": banner stays 1h 23m, Today shows 5h 38m with clamped progress bar', async () => {
    const user = userEvent.setup();
    renderHomePage();

    const markCompleteBtn = screen.getByRole('button', { name: /mark complete/i });
    await user.click(markCompleteBtn);

    // 1. Banner stays 1h 23m because remaining scheduled work still exceeds target
    const statusBanner = screen.getByRole('status');
    expect(statusBanner).toHaveTextContent("Today's plan runs 1h 23m past your 6h focus target.");

    // 2. Today focus shows 5h 38m of 6h target
    expect(screen.getByText('5h 38m')).toBeInTheDocument();
    expect(screen.getByText('of 6h focus target')).toBeInTheDocument();

    // 3. Today progress bar is 94% (338m of 360m)
    const todayBar = screen.getByRole('progressbar', { name: /today focus: 5h 38m of 6h/i });
    expect(todayBar).toHaveAttribute('aria-valuenow', '94');

    // 4. Next task becomes Now task
    expect(screen.getByRole('heading', { level: 2, name: 'Model Review' })).toBeInTheDocument();
  });

  it('handles "Open details": opens read-only Radix Dialog with task metrics and closes', async () => {
    const user = userEvent.setup();
    renderHomePage();

    const openDetailsBtn = screen.getByRole('button', { name: /open details/i });
    await user.click(openDetailsBtn);

    // Radix Dialog content is displayed
    const dialog = await screen.findByRole('dialog');
    expect(dialog).toBeInTheDocument();

    // Verify task metrics inside dialog
    expect(within(dialog).getByText('AI Research Sprint')).toBeInTheDocument();
    expect(within(dialog).getByText('#482 · Metis Core')).toBeInTheDocument();
    expect(within(dialog).getByText('4h 30m')).toBeInTheDocument();
    expect(within(dialog).getByText('3h 04m')).toBeInTheDocument();
    expect(within(dialog).getByText('1h 26m')).toBeInTheDocument();

    // Close dialog using exact button name 'Close'
    const closeBtn = within(dialog).getByRole('button', { name: 'Close' });
    await user.click(closeBtn);

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });
});
