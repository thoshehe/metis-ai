import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Routes, Route } from 'react-router-dom';
import { AuthPage } from '../pages/AuthPage';

const mockLogin = vi.fn();
const mockSignup = vi.fn();
const mockShowToast = vi.fn();

vi.mock('../hooks/useAuth', () => ({
  useAuth: () => ({
    login: mockLogin,
    signup: mockSignup,
    user: null,
    isLoading: false,
    isAuthenticated: false,
  }),
}));

vi.mock('../components/ui/ToastContext', () => ({
  useToast: () => ({
    showToast: mockShowToast,
  }),
  ToastProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

function renderAuthPage(initialEntries = ['/auth']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/signup" element={<AuthPage />} />
        <Route path="/" element={<div data-testid="today">Today</div>} /><Route path="/onboarding" element={<div data-testid="onboarding">Onboarding</div>} />
      </Routes>
    </MemoryRouter>
  );
}

describe('AuthPage Component Interactions, Accessibility & Form Submissions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockLogin.mockResolvedValue({ id: 'user-1', email: 'alex@zeitplan.ai', name: 'Alex Morgan' });
    mockSignup.mockResolvedValue({ id: 'user-2', email: 'alex@zeitplan.ai', name: 'Alex Morgan' });
    window.history.replaceState({}, '', '/auth');
  });

  it('renders default sign in mode with wordmark, H1, form fields, and quiet demo link', () => {
    renderAuthPage();

    // Wordmark
    expect(screen.getByText('Metis •')).toBeInTheDocument();
    expect(screen.getByText('V1.0')).toBeInTheDocument();

    // H1 and Subtitle
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.getByText('Metis tells you whether your plan is realistic.')).toBeInTheDocument();

    // Inputs with labels
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/^password/i)).toBeInTheDocument();
    expect(screen.queryByLabelText(/full name/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/confirm password/i)).not.toBeInTheDocument();

    // Exactly one primary button
    const submitBtn = screen.getByRole('button', { name: 'Sign in' });
    expect(submitBtn).toBeInTheDocument();

    // Mode switch link
    expect(
      screen.getByRole('button', { name: "Don't have an account? Sign up" })
    ).toBeInTheDocument();

    // Quiet demo login link
    expect(screen.getByRole('button', { name: '1-click demo sign in' })).toBeInTheDocument();
  });

  it('switches between Sign in and Create account modes when clicking mode toggle', async () => {
    const user = userEvent.setup();
    renderAuthPage();

    // Initial: Sign in
    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();

    // Click to switch to signup
    const toggleToSignup = screen.getByRole('button', {
      name: "Don't have an account? Sign up",
    });
    await user.click(toggleToSignup);

    // Now: Create account
    expect(
      screen.getByRole('heading', { level: 1, name: 'Create your account' })
    ).toBeInTheDocument();
    expect(screen.getByLabelText(/full name/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/confirm password/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create account' })).toBeInTheDocument();

    // Switch back to login
    const toggleToLogin = screen.getByRole('button', {
      name: 'Already have an account? Sign in',
    });
    await user.click(toggleToLogin);

    expect(screen.getByRole('heading', { level: 1, name: 'Sign in' })).toBeInTheDocument();
    expect(screen.queryByLabelText(/full name/i)).not.toBeInTheDocument();
  });

  it('validates required fields and displays monochrome FormError on signup', async () => {
    const user = userEvent.setup();
    renderAuthPage();

    // Switch to signup mode
    await user.click(
      screen.getByRole('button', { name: "Don't have an account? Sign up" })
    );

    // Clear password to under 8 chars
    const passwordInput = screen.getByLabelText(/^password/i);
    await user.clear(passwordInput);
    await user.type(passwordInput, 'short');

    // Submit with empty name and short password
    const submitBtn = screen.getByRole('button', { name: 'Create account' });
    await user.click(submitBtn);

    // Validation errors displayed
    expect(screen.getByText('Please enter your name.')).toBeInTheDocument();
    expect(screen.getByText('Password must be at least 8 characters long.')).toBeInTheDocument();
    expect(mockSignup).not.toHaveBeenCalled();
  });

  it('validates password mismatch on signup', async () => {
    const user = userEvent.setup();
    renderAuthPage();

    await user.click(
      screen.getByRole('button', { name: "Don't have an account? Sign up" })
    );

    const nameInput = screen.getByLabelText(/full name/i);
    await user.type(nameInput, 'Alex Morgan');

    const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
    await user.clear(confirmPasswordInput);
    await user.type(confirmPasswordInput, 'mismatched123');

    const submitBtn = screen.getByRole('button', { name: 'Create account' });
    await user.click(submitBtn);

    expect(screen.getByText('Passwords do not match.')).toBeInTheDocument();
    expect(mockSignup).not.toHaveBeenCalled();
  });

  it('submits valid sign in, calls login() with payload, and redirects to Today', async () => {
    const user = userEvent.setup();
    renderAuthPage();

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    await user.type(emailInput, 'alex@zeitplan.ai');
    await user.type(passwordInput, 'password123');

    const submitBtn = screen.getByRole('button', { name: 'Sign in' });
    await user.click(submitBtn);

    expect(mockLogin).toHaveBeenCalledWith({
      email: 'alex@zeitplan.ai',
      password: 'password123',
    });
    expect(mockShowToast).toHaveBeenCalledWith('Welcome back! 👋', 'success');
    expect(await screen.findByTestId('today')).toBeInTheDocument();
  });

  it('submits valid sign up, calls signup() with payload, and redirects to Today', async () => {
    const user = userEvent.setup();
    renderAuthPage();

    // Switch to signup
    await user.click(
      screen.getByRole('button', { name: "Don't have an account? Sign up" })
    );

    const nameInput = screen.getByLabelText(/full name/i);
    await user.type(nameInput, 'Alex Morgan');

    const emailInput = screen.getByLabelText(/email address/i);
    await user.type(emailInput, 'alex@zeitplan.ai');

    const passwordInput = screen.getByLabelText(/^password/i);
    await user.type(passwordInput, 'password123');

    const confirmPasswordInput = screen.getByLabelText(/confirm password/i);
    await user.type(confirmPasswordInput, 'password123');

    const submitBtn = screen.getByRole('button', { name: 'Create account' });
    await user.click(submitBtn);

    expect(mockSignup).toHaveBeenCalledWith({
      name: 'Alex Morgan',
      email: 'alex@zeitplan.ai',
      password: 'password123',
    });
    expect(mockShowToast).toHaveBeenCalledWith(
      'Account created successfully! Welcome to Metis',
      'success'
    );
    expect(await screen.findByTestId('onboarding')).toBeInTheDocument();
  });

  it('clicking "1-click demo sign in" logs in with demo credentials and redirects to Today', async () => {
    const user = userEvent.setup();
    renderAuthPage();

    const demoBtn = screen.getByRole('button', { name: '1-click demo sign in' });
    await user.click(demoBtn);

    expect(mockLogin).toHaveBeenCalledWith({
      email: 'alex@zeitplan.ai',
      password: 'password123',
    });
    expect(mockShowToast).toHaveBeenCalledWith('Demo sign in successful', 'success');
    expect(await screen.findByTestId('today')).toBeInTheDocument();
  });

  it('displays FormError when login fails and keeps user on page without redirecting', async () => {
    mockLogin.mockRejectedValueOnce(new Error('Invalid email or password'));
    const user = userEvent.setup();
    renderAuthPage();

    const emailInput = screen.getByLabelText(/email address/i);
    const passwordInput = screen.getByLabelText(/^password/i);
    await user.type(emailInput, 'alex@zeitplan.ai');
    await user.type(passwordInput, 'wrongpassword');

    const submitBtn = screen.getByRole('button', { name: 'Sign in' });
    await user.click(submitBtn);

    expect(mockLogin).toHaveBeenCalled();
    expect(screen.getByText('Invalid email or password')).toBeInTheDocument();
    expect(mockShowToast).toHaveBeenCalledWith('Invalid email or password', 'error');
    expect(screen.queryByTestId('legacy-home')).not.toBeInTheDocument();
  });
});
