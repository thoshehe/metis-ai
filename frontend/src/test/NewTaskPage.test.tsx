import { describe, it, expect, beforeEach } from 'vitest';
import { render, screen, act } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { TooltipProvider } from '@radix-ui/react-tooltip';
import { NewTaskPage } from '../pages/metis/NewTaskPage';
import { planStoreActions } from '../data/store';

function renderNewTaskPage(initialEntries = ['/new-task']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <TooltipProvider>
        <NewTaskPage />
      </TooltipProvider>
    </MemoryRouter>
  );
}

describe('NewTaskPage Component Interactions', () => {
  beforeEach(() => {
    act(() => {
      planStoreActions.resetStore();
    });
    window.history.replaceState({}, '', '/new-task');
  });

  it('renders fits scenario by default with verdict and form controls', () => {
    renderNewTaskPage();

    // 1. Page Title (H1)
    expect(screen.getByRole('heading', { level: 1, name: 'New task' })).toBeInTheDocument();

    // 2. Verdict: Fits your plan
    expect(screen.getByText('Fits your plan')).toBeInTheDocument();
    expect(screen.getByText('Live verification')).toBeInTheDocument();

    // 3. Form initial values
    const titleInput = screen.getByLabelText(/task title/i);
    expect(titleInput).toHaveValue('Draft architecture RFC for distributed indexer');

    // 4. Calculated metrics
    expect(screen.getByText(/your estimate/i)).toBeInTheDocument();
    expect(screen.getByText('1h 30m')).toBeInTheDocument();
    expect(screen.getAllByText('1h 37m').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/free focus time before deadline:/i)).toBeInTheDocument();
    expect(screen.getByText('10h 20m')).toBeInTheDocument();

    // 5. Fits specific sections
    expect(screen.getByText('Other options')).toBeInTheDocument();
    expect(screen.getByText('Friday Timeline Preview')).toBeInTheDocument();
    expect(screen.getByText('Draft RFC')).toBeInTheDocument();

    // 6. Action buttons
    expect(screen.getByRole('button', { name: /cancel/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /confirm slot/i })).toBeInTheDocument();
  });

  it('validates required task title with monochrome error', async () => {
    const user = userEvent.setup();
    renderNewTaskPage();

    const titleInput = screen.getByLabelText(/task title/i);
    await user.clear(titleInput);

    const confirmBtn = screen.getByRole('button', { name: /confirm slot/i });
    await user.click(confirmBtn);

    // FormError should be rendered with alert
    const errorMsg = await screen.findByText('Task title is required');
    expect(errorMsg).toBeInTheDocument();
    expect(titleInput).toHaveAttribute('aria-invalid', 'true');
  });

  it('dynamically flips from fits to shortfall when custom duration exceeds capacity', async () => {
    const user = userEvent.setup();
    renderNewTaskPage();

    // Initially fits
    expect(screen.getByText('Fits your plan')).toBeInTheDocument();

    // Click "Custom" chip
    const customChip = screen.getByRole('button', { name: 'Custom' });
    await user.click(customChip);

    // Enter large duration that exceeds 620 min (e.g. 600 min -> 648 adjusted > 620)
    const customMinutesInput = await screen.findByLabelText(/duration in minutes/i);
    await user.clear(customMinutesInput);
    await user.type(customMinutesInput, '600');

    // Live evaluation dynamically flips to shortfall
    expect(await screen.findByText("Doesn't fit before your deadline")).toBeInTheDocument();
    expect(screen.getByText(/28m Shortfall/i)).toBeInTheDocument();
  });

  it('renders shortfall scenario directly via ?state=shortfall with 3 resolution cards', () => {
    // Set window search for dev simulation
    window.history.replaceState({}, '', '/new-task?state=shortfall');
    renderNewTaskPage(['/new-task?state=shortfall']);

    // Verdict: Doesn't fit before your deadline
    expect(screen.getByText("Doesn't fit before your deadline")).toBeInTheDocument();

    // Capacity bar with shortfall metrics
    expect(screen.getByText(/3h 48m Available/i)).toBeInTheDocument();
    expect(screen.getAllByText(/2h 41m Shortfall/i).length).toBeGreaterThanOrEqual(1);

    // Exactly 3 resolution cards
    expect(screen.getByText('Choose how to resolve it')).toBeInTheDocument();
    expect(screen.getByText('Move deadline to Mon, Oct 28, 12:00 PM')).toBeInTheDocument();
    expect(screen.getByText('Reduce scope to ~3h 21m')).toBeInTheDocument();
    expect(screen.getByText('Make room by moving other tasks')).toBeInTheDocument();

    // Negative constraints: No forbidden options
    expect(screen.queryByText(/extend daily hours/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/expand buffer/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/split task/i)).not.toBeInTheDocument();

    // Action buttons in shortfall
    expect(screen.getByRole('button', { name: /keep anyway \(marked at risk\)/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /apply selected option/i })).toBeInTheDocument();
  });

  it('allows selecting resolution card and applying it', async () => {
    const user = userEvent.setup();
    window.history.replaceState({}, '', '/new-task?state=shortfall');
    renderNewTaskPage(['/new-task?state=shortfall']);

    // Select second resolution option: Reduce scope
    const reduceScopeCard = screen.getByText('Reduce scope to ~3h 21m').closest('[role="radio"]');
    expect(reduceScopeCard).not.toBeNull();
    if (reduceScopeCard) {
      await user.click(reduceScopeCard);
    }

    const applyBtn = screen.getByRole('button', { name: /apply selected option/i });
    await user.click(applyBtn);

    // Feedback banner displayed
    expect(
      await screen.findByText(/resolution applied: "reduce scope to ~3h 21m" confirmed\./i)
    ).toBeInTheDocument();
  });

  it('in manual mode, hides proposed actions while keeping verdict and metrics; switching back restores them', async () => {
    // 1. Initial fits in suggest mode has "Other options"
    const { unmount } = renderNewTaskPage(['/new-task']);
    expect(screen.getByText('Other options')).toBeInTheDocument();

    // Switch to manual mode
    act(() => {
      planStoreActions.setAutonomyMode('manual');
    });

    // "Other options" is hidden in manual mode
    expect(screen.queryByText('Other options')).not.toBeInTheDocument();
    // Verdict & form controls remain
    expect(screen.getByText('Fits your plan')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Confirm slot' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();

    unmount();

    // In shortfall scenario under manual mode
    window.history.replaceState({}, '', '/new-task?state=shortfall');
    renderNewTaskPage(['/new-task?state=shortfall']);

    // Verdict, capacity metrics, Cancel, Keep anyway remain
    expect(screen.getByText("Doesn't fit before your deadline")).toBeInTheDocument();
    expect(screen.getByText(/3h 48m Available/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Cancel' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /keep anyway \(marked at risk\)/i })).toBeInTheDocument();

    // Resolution cards and "Apply selected option" are hidden
    expect(screen.queryByText('Choose how to resolve it')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /apply selected option/i })).not.toBeInTheDocument();

    // Switching back to suggest restores them
    act(() => {
      planStoreActions.setAutonomyMode('suggest');
    });
    expect(screen.getByText('Choose how to resolve it')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /apply selected option/i })).toBeInTheDocument();
  });

  it('shows "Not checked · Google Calendar is not connected" when Google Calendar is disconnected', () => {
    act(() => {
      planStoreActions.setGoogleCalendarConnected(false);
    });
    renderNewTaskPage(['/new-task']);

    expect(
      screen.getByText('Not checked · Google Calendar is not connected')
    ).toBeInTheDocument();
  });
});
