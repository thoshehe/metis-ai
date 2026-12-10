import React, { useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/ui/ToastContext';
import { Input } from '../components/metis/ui/Input';
import { Button } from '../components/metis/ui/Button';
import { FormError } from '../components/metis/ui/FormError';
import { usePageTitle } from '../hooks/metis';

type AuthMode = 'login' | 'signup' | 'forgot';

const isValidAuthMode = (value: string | null): value is AuthMode => {
  return value === 'login' || value === 'signup' || value === 'forgot';
};

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const location = useLocation();
  const from = location.state?.from;
  const destination = typeof from?.pathname === 'string' && /^\/(?!\/)/.test(from.pathname) && !from.pathname.includes('\\')
    ? from.pathname + (from.search || '') + (from.hash || '') : '/';
  const queryMode = searchParams.get('mode');
  const defaultMode: AuthMode = isValidAuthMode(queryMode) ? queryMode : location.pathname === '/signup' ? 'signup' : 'login';

  const [mode, setMode] = useState<AuthMode>(defaultMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  usePageTitle(mode === 'login' ? 'Sign in' : 'Create your account');

  const { login, signup } = useAuth();
  const { showToast } = useToast();

  const getErrorMessage = (error: unknown, fallback: string) => {
    if (error instanceof Error && error.message.trim()) {
      return error.message;
    }
    if (typeof error === 'string' && error.trim()) {
      return error;
    }
    return fallback;
  };

  const handleModeSwitch = (newMode: AuthMode) => {
    setMode(newMode);
    setFieldErrors({});
    setFormError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    setFieldErrors({});
    setFormError(null);

    // ============================================================
    // FORGOT PASSWORD
    // ============================================================
    if (mode === 'forgot') {
      showToast('Password reset is not implemented yet.', 'info');
      handleModeSwitch('login');
      return;
    }

    // ============================================================
    // SIGN UP VALIDATION
    // ============================================================
    if (mode === 'signup') {
      const errors: Record<string, string> = {};
      const trimmedName = name.trim();
      const trimmedEmail = email.trim();

      if (!trimmedName) {
        errors.name = 'Please enter your name.';
      }
      if (!trimmedEmail) {
        errors.email = 'Please enter your email.';
      }
      if (password.length < 8) {
        errors.password = 'Password must be at least 8 characters long.';
      }
      if (password !== confirmPassword) {
        errors.confirmPassword = 'Passwords do not match.';
      }

      if (Object.keys(errors).length > 0) {
        setFieldErrors(errors);
        return;
      }

      setIsLoading(true);
      try {
        await signup({
          name: trimmedName,
          email: trimmedEmail,
          password,
        });

        showToast('Account created successfully! Welcome to Metis', 'success');

          navigate('/onboarding', { replace: true, state: { from } });
      } catch (error: unknown) {
        const message = getErrorMessage(
          error,
          'Registration failed. Please try again.'
        );
        setFormError(message);
        showToast(message, 'error');
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // ============================================================
    // LOGIN
    // ============================================================
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setFieldErrors({ email: 'Please enter your email.' });
      return;
    }
    if (!password) {
      setFieldErrors({ password: 'Please enter your password.' });
      return;
    }

    setIsLoading(true);
    try {
      await login({
        email: trimmedEmail,
        password,
      });

      showToast('Welcome back! 👋', 'success');

      navigate(destination, { replace: true });
    } catch (error: unknown) {
      const message = getErrorMessage(
        error,
        'Authentication failed. Please check your credentials and try again.'
      );
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoInstantLogin = async () => {
    if (!import.meta.env.DEV) return;
    if (isLoading) return;

    setFieldErrors({});
    setFormError(null);
    setIsLoading(true);

    try {
      await login({
        email: 'alex@zeitplan.ai',
        password: 'password123',
      });

      showToast('Demo sign in successful', 'success');

      navigate(destination, { replace: true });
    } catch (error: unknown) {
      const message = getErrorMessage(
        error,
        'Demo login failed. Please make sure the backend is running.'
      );
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <main className="min-h-screen bg-metis-page flex flex-col items-center justify-center p-6 text-metis-text font-metis-sans">
      <div className="w-full max-w-[400px] flex flex-col gap-6">
        {/* Wordmark Header */}
        <div className="flex items-center justify-between select-none">
          <div className="flex items-center gap-2">
            <span className="text-[17px] font-semibold text-metis-text tracking-tight font-metis-sans">
              Metis •
            </span>
            <span className="text-xs font-medium text-metis-text-secondary bg-metis-surface-subtle border border-metis-border px-1.5 py-0.5 rounded-md font-metis-mono tabular-nums">
              V1.0
            </span>
          </div>
        </div>

        {/* Centered Auth Card */}
        <div className="bg-metis-white border border-metis-border rounded-xl p-8 space-y-6 shadow-none">
          <div className="space-y-1">
            <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text tracking-tight font-metis-sans">
              {mode === 'login' ? 'Sign in' : 'Create your account'}
            </h1>
            <p className="text-sm text-metis-text-secondary font-metis-sans">
              Metis tells you whether your plan is realistic.
            </p>
          </div>

          {formError && <FormError message={formError} />}

          <form onSubmit={handleSubmit} className="space-y-4" noValidate>
            {mode === 'signup' && (
              <Input
                id="auth-name"
                label="Full name"
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Alex Morgan"
                disabled={isLoading}
                error={fieldErrors.name}
              />
            )}

            <Input
              id="auth-email"
              label="Email address"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              disabled={isLoading}
              error={fieldErrors.email}
            />

            <Input
              id="auth-password"
              label="Password"
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              disabled={isLoading}
              error={fieldErrors.password}
            />

            {mode === 'signup' && (
              <Input
                id="auth-confirm-password"
                label="Confirm password"
                type="password"
                required
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="••••••••"
                disabled={isLoading}
                error={fieldErrors.confirmPassword}
              />
            )}

            <Button
              type="submit"
              variant="primary"
              className="w-full mt-2"
              isLoading={isLoading}
              disabled={isLoading}
            >
              {isLoading
                ? 'Authenticating...'
                : mode === 'login'
                ? 'Sign in'
                : 'Create account'}
            </Button>
          </form>

          {/* Mode switch link */}
          <div className="text-center pt-2">
            <button
              type="button"
              onClick={() => handleModeSwitch(mode === 'login' ? 'signup' : 'login')}
              disabled={isLoading}
              className="text-xs text-metis-text-secondary hover:text-metis-text underline underline-offset-4 cursor-pointer transition-colors metis-focus-ring rounded-sm"
            >
              {mode === 'login'
                ? "Don't have an account? Sign up"
                : 'Already have an account? Sign in'}
            </button>
          </div>

          {/* Quiet demo login link (DEV only) */}
          {import.meta.env.DEV && (
            <div className="pt-4 border-t border-metis-border flex items-center justify-center">
              <button
                type="button"
                onClick={handleDemoInstantLogin}
                disabled={isLoading}
                className="text-xs text-metis-text-secondary hover:text-metis-text font-medium transition-colors cursor-pointer metis-focus-ring rounded-sm"
              >
                {isLoading ? 'Authenticating...' : '1-click demo sign in'}
              </button>
            </div>
          )}
        </div>
      </div>
    </main>
  );
};
