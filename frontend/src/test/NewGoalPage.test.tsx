import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { TooltipProvider } from '@radix-ui/react-tooltip';
import { NewGoalPage } from '../pages/metis/NewGoalPage';
import { planStoreActions } from '../data/store';

function renderNewGoalPage(initialEntries = ['/goals/new']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <TooltipProvider>
        <Routes>
          <Route path="/goals/new" element={<NewGoalPage />} />
          <Route path="/goals" element={<div data-testid="goals-page">Goals List</div>} />
        </Routes>
      </TooltipProvider>
    </MemoryRouter>
  );
}

describe('NewGoalPage Component Interactions & Scenarios', () => {
  beforeEach(() => {
    act(() => {
      planStoreActions.resetStore();
    });
    window.history.replaceState({}, '', '/goals/new');
  });

  it('renders default fits scenario with 3 fields, calculated metrics box, and action buttons', () => {
    renderNewGoalPage();

    // 1. Single H1 & Subtitle
    expect(screen.getByRole('heading', { level: 1, name: 'New goal' })).toBeInTheDocument();
    expect(
      screen.getByText('Evaluate schedule fit and define key milestones.')
    ).toBeInTheDocument();

    // 2. Exactly three fields in the form
    const titleInput = screen.getByLabelText(/goal/i);
    expect(titleInput).toHaveValue('Prepare conference talk');

    const dateInput = screen.getByLabelText(/target date/i);
    expect(dateInput).toHaveValue('2024-11-15');

    const effortInput = screen.getByLabelText(/estimated effort in hours/i);
    expect(effortInput).toHaveValue(20);

    // 3. Verdict: Fits your plan
    expect(screen.getByText('Fits your plan')).toBeInTheDocument();

    // 4. Calculated metrics box
    expect(screen.getByText('Calculated')).toBeInTheDocument();
    expect(screen.getByText(/your estimate/i)).toBeInTheDocument();
    expect(screen.getByText('20h')).toBeInTheDocument();
    expect(screen.getByText('21h 36m')).toBeInTheDocument();
    expect(screen.getByText('(your tasks run ~8% over)')).toBeInTheDocument();

    expect(screen.getByText(/free focus time before nov 15/i)).toBeInTheDocument();
    expect(screen.getByText('28h 17m')).toBeInTheDocument();

    expect(screen.getByText(/spare focus time/i)).toBeInTheDocument();
    expect(screen.getByText('6h 41m')).toBeInTheDocument();

    // 5. Expandable Task Split Preview trigger
    expect(
      screen.getByRole('button', { name: /preview the 4 tasks metis will create/i })
    ).toHaveAttribute('aria-expanded', 'false');

    // 6. Action buttons in fits scenario
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create plan' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /apply selected option/i })).not.toBeInTheDocument();
  });

  it('live interaction: raising effort flips fits to shortfall dynamically', async () => {
    const user = userEvent.setup();
    renderNewGoalPage();

    // Initial fits
    expect(screen.getByText('Fits your plan')).toBeInTheDocument();

    // Raise effort from 20 to 35 hours
    const effortInput = screen.getByLabelText(/estimated effort in hours/i);
    await user.clear(effortInput);
    await user.type(effortInput, '35');

    // Dynamically flips to shortfall
    expect(screen.getByText('Not realistic as set')).toBeInTheDocument();
    expect(screen.getByText(/capacity runway/i)).toBeInTheDocument();
    expect(screen.getByText(/choose how to resolve it/i)).toBeInTheDocument();

    // Action bar updates
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep anyway (marked at risk)' })).toBeInTheDocument();
    const applyBtn = screen.getByRole('button', { name: 'Apply selected option' });
    expect(applyBtn).toBeInTheDocument();
    expect(applyBtn).toBeDisabled();
  });

  it('live interaction: in shortfall, moving date later flips shortfall to fits', async () => {
    const user = userEvent.setup();
    // Render in shortfall simulation scenario
    window.history.replaceState({}, '', '/goals/new?state=shortfall');
    renderNewGoalPage(['/goals/new?state=shortfall']);

    expect(screen.getByText('Not realistic as set')).toBeInTheDocument();
    expect(screen.getByText('9h 26m')).toBeInTheDocument(); // Free focus time before Nov 15
    expect(screen.getByText('12h 10m')).toBeInTheDocument(); // Short by

    // Move date from Nov 15 to Dec 20
    const dateInput = screen.getByLabelText(/target date/i);
    await user.clear(dateInput);
    await user.type(dateInput, '2024-12-20');

    // Re-evaluates live -> more weeks -> flips back to fits!
    expect(screen.getByText('Fits your plan')).toBeInTheDocument();
  });

  it('resolution options selection enables Apply button and applies selected option', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/goals/new?state=shortfall');
    renderNewGoalPage(['/goals/new?state=shortfall']);

    const applyBtn = screen.getByRole('button', { name: 'Apply selected option' });
    expect(applyBtn).toBeDisabled();

    // Option 1: Move date to Mon, Dec 16
    const option1 = screen.getByRole('radio', { name: /move the date to mon, dec 16/i });
    expect(option1).toBeInTheDocument();
    expect(screen.getByText(/adds 31 days to give you the 12h 10m you need/i)).toBeInTheDocument();

    // Option 2: Reduce scope to about 8h 34m
    expect(screen.getByText(/reduce scope to about 8h 34m of work/i)).toBeInTheDocument();

    // Option 3: Pause 'Ship Metis v1 beta'
    expect(screen.getByText(/pause 'ship metis v1 beta'/i)).toBeInTheDocument();
    expect(screen.getByText(/frees 11h 40m a week/i)).toBeInTheDocument();

    // Click Option 1
    await user.click(option1);
    expect(applyBtn).not.toBeDisabled();

    // Apply selected option
    await user.click(applyBtn);

    // Shows polite confirmation banner
    const feedback = screen.getByRole('status');
    expect(feedback).toHaveTextContent(/plan created/i);
  });

  it('expands and collapses task breakdown preview with aria-expanded and splitTasks durations', async () => {
    const user = userEvent.setup();
    renderNewGoalPage();

    const trigger = screen.getByRole('button', { name: /preview the 4 tasks metis will create/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Outline and structure')).not.toBeInTheDocument();

    // Click to expand
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');

    // 4 tasks rendered with percentage chips and durations
    expect(screen.getByText('Outline and structure')).toBeInTheDocument();
    expect(screen.getAllByText('5h 24m')).toHaveLength(2); // Outline (25%) and Rehearse (25%)

    expect(screen.getByText('Draft the talk')).toBeInTheDocument();
    expect(screen.getByText('7h 34m')).toBeInTheDocument();

    expect(screen.getByText('Rehearse')).toBeInTheDocument();

    expect(screen.getByText('Review and polish')).toBeInTheDocument();
    expect(screen.getByText('3h 14m')).toBeInTheDocument();

    // Click to collapse
    await user.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Outline and structure')).not.toBeInTheDocument();
  });

  it('displays inline FormErrors in validation simulation state (?state=validation)', () => {
    window.history.replaceState({}, '', '/goals/new?state=validation');
    renderNewGoalPage(['/goals/new?state=validation']);

    // Empty title error
    expect(screen.getByText('Goal title is required.')).toBeInTheDocument();

    // Effort > 500 error
    expect(screen.getByText('Estimated effort cannot exceed 500 hours.')).toBeInTheDocument();
  });

  it('cancel button navigates back to /goals', async () => {
    const user = userEvent.setup();
    renderNewGoalPage();

    const cancelBtn = screen.getByRole('button', { name: 'Cancel' });
    await user.click(cancelBtn);

    expect(screen.getByTestId('goals-page')).toBeInTheDocument();
  });

  it('in manual mode, hides shortfall resolution cards and apply button; switching back restores them', async () => {
    // Render in shortfall simulation scenario
    window.history.replaceState({}, '', '/goals/new?state=shortfall');
    renderNewGoalPage(['/goals/new?state=shortfall']);

    // In suggest mode (default), resolution options and apply button are present
    expect(screen.getByText('Choose how to resolve it')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apply selected option' })).toBeInTheDocument();

    // Switch to manual mode
    act(() => {
      planStoreActions.setAutonomyMode('manual');
    });

    // In manual mode, resolution options and apply button are hidden
    expect(screen.queryByText('Choose how to resolve it')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Apply selected option' })).not.toBeInTheDocument();

    // Verdict, Calculated metrics box, task preview, Cancel, and Keep anyway remain
    expect(screen.getByText('Not realistic as set')).toBeInTheDocument();
    expect(screen.getByText('Calculated')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Keep anyway (marked at risk)' })).toBeInTheDocument();

    // Switching back restores them
    act(() => {
      planStoreActions.setAutonomyMode('suggest');
    });
    expect(screen.getByText('Choose how to resolve it')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Apply selected option' })).toBeInTheDocument();
  });
});

