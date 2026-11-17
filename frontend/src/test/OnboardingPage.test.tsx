import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { OnboardingPage } from '../pages/OnboardingPage';

const mockApiPost = vi.fn();
const mockShowToast = vi.fn();

vi.mock('../lib/api', () => ({
  api: {
    post: (...args: unknown[]) => mockApiPost(...args),
  },
}));

vi.mock('../components/ui/ToastContext', () => ({
  useToast: () => ({
    showToast: mockShowToast,
  }),
  ToastProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

function renderOnboardingPage(initialEntries = ['/onboarding']) {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
    },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter initialEntries={initialEntries}>
        <Routes>
          <Route path="/onboarding" element={<OnboardingPage />} />
          <Route path="/legacy/home" element={<div data-testid="legacy-home">Legacy Home</div>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>
  );
}

describe('OnboardingPage Component Interactions, Step Navigation & API Completion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApiPost.mockResolvedValue({ success: true });
    window.history.replaceState({}, '', '/onboarding');
  });

  it('renders Step 1 of 6 with wordmark, segmented progress bar, headline, and continue button', () => {
    renderOnboardingPage();

    // Wordmark & counter
    expect(screen.getByText('Metis •')).toBeInTheDocument();
    expect(screen.getByText('Step 1 of 6')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Skip to app' })).toBeInTheDocument();

    // Progress bar
    const progressbar = screen.getByRole('progressbar');
    expect(progressbar).toHaveAttribute('aria-valuenow', '1');
    expect(progressbar).toHaveAttribute('aria-valuemax', '6');

    // Step 0 Headline & features
    expect(
      screen.getByRole('heading', { level: 1, name: 'Plan smarter & achieve your goals' })
    ).toBeInTheDocument();
    expect(screen.getByText('System Overview')).toBeInTheDocument();
    expect(screen.getByText('1. Deterministic capacity forecasting')).toBeInTheDocument();

    // Single primary Continue button (no Back button on step 0)
    expect(screen.getByRole('button', { name: 'Continue' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();
  });

  it('advances through survey steps and allows selecting options with mouse and keyboard', async () => {
    const user = userEvent.setup();
    renderOnboardingPage();

    // Click Continue to go to Step 2 (Peak Focus Zones)
    await user.click(screen.getByRole('button', { name: 'Continue' }));

    expect(screen.getByText('Step 2 of 6')).toBeInTheDocument();
    expect(screen.getByText('Peak Focus Zones')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'When is your focus sharpest?' })
    ).toBeInTheDocument();

    // Back button is now available
    expect(screen.getByRole('button', { name: 'Back' })).toBeInTheDocument();

    // Options rendered with role="radio"
    const morningOpt = screen.getByRole('radio', { name: /morning deep focus/i });
    const afternoonOpt = screen.getByRole('radio', { name: /afternoon sprint/i });
    expect(morningOpt).toHaveAttribute('aria-checked', 'true'); // default selected
    expect(afternoonOpt).toHaveAttribute('aria-checked', 'false');

    // Click Afternoon Sprint
    await user.click(afternoonOpt);
    expect(morningOpt).toHaveAttribute('aria-checked', 'false');
    expect(afternoonOpt).toHaveAttribute('aria-checked', 'true');

    // Keyboard selection: focus Night Owl and press Space
    const nightOpt = screen.getByRole('radio', { name: /night owl mode/i });
    nightOpt.focus();
    await user.keyboard(' ');
    expect(nightOpt).toHaveAttribute('aria-checked', 'true');
    expect(afternoonOpt).toHaveAttribute('aria-checked', 'false');
  });

  it('back button navigates to the previous step', async () => {
    const user = userEvent.setup();
    renderOnboardingPage();

    // Step 1 -> Step 2
    await user.click(screen.getByRole('button', { name: 'Continue' }));
    expect(screen.getByText('Step 2 of 6')).toBeInTheDocument();

    // Click Back
    await user.click(screen.getByRole('button', { name: 'Back' }));
    expect(screen.getByText('Step 1 of 6')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Back' })).not.toBeInTheDocument();
  });

  it('navigates to Step 6, reviews summary, and completes onboarding with proper payload', async () => {
    const user = userEvent.setup();
    renderOnboardingPage();

    // Advance through steps 0, 1, 2, 3, 4 to reach step 5 (Step 6 of 6)
    for (let i = 0; i < 5; i++) {
      await user.click(screen.getByRole('button', { name: 'Continue' }));
    }

    // Step 6 of 6: Calibrated Summary
    expect(screen.getByText('Step 6 of 6')).toBeInTheDocument();
    expect(screen.getByText('Workspace Calibrated')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Your intelligent space is ready' })
    ).toBeInTheDocument();

    // Calibrated configuration details
    expect(screen.getByText('Calibrated Focus Configuration')).toBeInTheDocument();
    expect(screen.getByText('Morning Deep Focus')).toBeInTheDocument();
    expect(screen.getByText('Procrastination')).toBeInTheDocument();
    expect(screen.getByText('Core Project Delivery')).toBeInTheDocument();

    // Launch Metis button replaces Continue
    const launchBtn = screen.getByRole('button', { name: 'Launch Metis' });
    expect(launchBtn).toBeInTheDocument();

    // Click Launch Metis
    await user.click(launchBtn);

    // Verify api.post called with correct mapped payload
    expect(mockApiPost).toHaveBeenCalledWith(
      '/users/onboarding/complete',
      expect.objectContaining({
        primaryStruggle: 'PROCRASTINATION',
        preferences: expect.objectContaining({
          primaryStruggle: 'PROCRASTINATION',
          energyPattern: 'MORNING_BIRD',
        }),
      })
    );

    expect(mockShowToast).toHaveBeenCalledWith('Welcome to Metis', 'success');
    expect(await screen.findByTestId('legacy-home')).toBeInTheDocument();
  });

  it('clicking "Skip to app" calls completeOnboarding immediately and redirects', async () => {
    const user = userEvent.setup();
    renderOnboardingPage();

    const skipBtn = screen.getByRole('button', { name: 'Skip to app' });
    await user.click(skipBtn);

    expect(mockApiPost).toHaveBeenCalledWith(
      '/users/onboarding/complete',
      expect.objectContaining({
        primaryStruggle: 'PROCRASTINATION',
      })
    );
    expect(mockShowToast).toHaveBeenCalledWith('Welcome to Metis', 'success');
    expect(await screen.findByTestId('legacy-home')).toBeInTheDocument();
  });
});
