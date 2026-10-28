import React, { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/ui/ToastContext';
import ShapeGrid from '../components/ui/ShapeGrid';
import {
  Clock,
  Sparkles,
  ArrowRight,
  Lock,
  Mail,
  User,
} from 'lucide-react';
import { motion } from 'framer-motion';

type AuthMode = 'login' | 'signup' | 'forgot';

const isValidAuthMode = (value: string | null): value is AuthMode => {
  return value === 'login' || value === 'signup' || value === 'forgot';
};

export const AuthPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const queryMode = searchParams.get('mode');
  const defaultMode: AuthMode = isValidAuthMode(queryMode)
    ? queryMode
    : 'login';

  const [mode, setMode] = useState<AuthMode>(defaultMode);

  const [name, setName] = useState('');

  const [email, setEmail] = useState('alex@zeitplan.ai');

  const [password, setPassword] = useState('password123');

  const [confirmPassword, setConfirmPassword] =
    useState('password123');

  const [rememberMe, setRememberMe] = useState(true);

  const [isLoading, setIsLoading] = useState(false);

  const { login, signup } = useAuth();
  const { showToast } = useToast();

  /**
   * Convert unknown errors into a safe user-facing message.
   */
  const getErrorMessage = (error: unknown, fallback: string) => {
    if (error instanceof Error && error.message.trim()) {
      return error.message;
    }

    if (typeof error === 'string' && error.trim()) {
      return error;
    }

    return fallback;
  };

  /**
   * Main authentication handler.
   */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (isLoading) {
      return;
    }

    setIsLoading(true);

    try {
      // ============================================================
      // LOGIN
      // ============================================================
      if (mode === 'login') {
        await login({
          email: email.trim(),
          password,
        });

        showToast('Welcome back! 👋', 'success');

        navigate('/legacy/home', { replace: true });

        return;
      }

      // ============================================================
      // SIGN UP
      // ============================================================
      if (mode === 'signup') {
        const trimmedName = name.trim();
        const trimmedEmail = email.trim();

        if (!trimmedName) {
          showToast('Please enter your name.', 'error');
          return;
        }

        if (password.length < 8) {
          showToast(
            'Password must be at least 8 characters long.',
            'error'
          );
          return;
        }

        if (password !== confirmPassword) {
          showToast('Passwords do not match.', 'error');
          return;
        }

        await signup({
          name: trimmedName,
          email: trimmedEmail,
          password,
        });

        showToast(
          'Account created successfully! Welcome to ZeitPlan ✨',
          'success'
        );

        navigate('/legacy/home', { replace: true });

        return;
      }

      // ============================================================
      // FORGOT PASSWORD
      // ============================================================
      if (mode === 'forgot') {
        showToast(
          'Password reset is not implemented yet.',
          'info'
        );

        setMode('login');

        return;
      }
    } catch (error: unknown) {
      const message = getErrorMessage(
        error,
        'Authentication failed. Please check your credentials and try again.'
      );

      showToast(message, 'error');

      // IMPORTANT:
      // Do NOT navigate anywhere here.
      //
      // If authentication fails:
      //
      // login()
      //   ↓
      // throws error
      //   ↓
      // catch
      //   ↓
      // show error
      //   ↓
      // remain on /auth
    } finally {
      setIsLoading(false);
    }
  };

  /**
   * One-click development/demo login.
   *
   * This must NEVER redirect when login fails.
   */
  const handleDemoInstantLogin = async () => {
    if (isLoading) {
      return;
    }

    setIsLoading(true);

    try {
      await login({
        email: 'alex@zeitplan.ai',
        password: 'password123',
      });

      showToast(
        'Instant Demo Login successful! 🚀',
        'success'
      );

      navigate('/legacy/home', { replace: true });
    } catch (error: unknown) {
      const message = getErrorMessage(
        error,
        'Demo login failed. Please make sure the backend is running.'
      );

      showToast(message, 'error');

      // IMPORTANT:
      // Never do navigate('/') here.
      //
      // Failed authentication means the user stays on /auth.
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--bg-base)] flex items-center justify-center p-4 relative overflow-hidden text-[var(--text-primary)]">
      {/* Background Calm Grid Layer */}
      <div className="absolute inset-0 z-0 opacity-40 pointer-events-none">
        <ShapeGrid 
          speed={0.06} 
          squareSize={48}
          direction='diagonal'
          borderColor='#D4CDBD'
          hoverFillColor='#E0DAD0'
          shape='square'
          hoverTrailAmount={3}
        />
      </div>

      {/* Subtle radial center highlight */}
      <div className="absolute inset-0 bg-radial from-transparent via-[var(--bg-base)]/60 to-[var(--bg-base)] pointer-events-none z-1" />

      {/* Auth Card Container */}
      <motion.div
        initial={{
          opacity: 0,
          scale: 0.98,
          y: 12,
        }}
        animate={{
          opacity: 1,
          scale: 1,
          y: 0,
        }}
        transition={{
          duration: 0.35,
          ease: [0.16, 1, 0.3, 1],
        }}
        className="relative z-10 w-full max-w-sm flex flex-col items-center"
      >
        {/* Brand Header */}
        <div className="text-center mb-6 space-y-1.5 select-none">
          <div className="inline-flex items-center justify-center w-11 h-11 rounded-xl bg-[var(--accent)] text-[var(--accent-text)] mb-1 shadow-xs">
            <Clock className="w-5 h-5" />
          </div>

          <h1 className="text-2xl font-bold font-display text-[var(--text-primary)] tracking-tight">
            ZeitPlan
          </h1>

          <p className="text-xs text-[var(--text-secondary)] max-w-xs mx-auto">
            Adaptive planning &amp; intelligent scheduling
          </p>
        </div>

        {/* Auth Card */}
        <div className="w-full bg-[var(--surface-card)] border border-[var(--border)] rounded-2xl p-6 shadow-xs space-y-4">
          {/* Mode Switcher */}
          <div className="flex items-center rounded-xl bg-[var(--surface-elevated)] p-1 border border-[var(--border)] text-xs font-medium">
            <button
              type="button"
              onClick={() => setMode('login')}
              disabled={isLoading}
              className={`flex-1 py-1.5 text-center rounded-lg transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                mode === 'login'
                  ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Sign In
            </button>

            <button
              type="button"
              onClick={() => setMode('signup')}
              disabled={isLoading}
              className={`flex-1 py-1.5 text-center rounded-lg transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                mode === 'signup'
                  ? 'bg-[var(--surface-card)] text-[var(--text-primary)] shadow-xs font-semibold'
                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              Sign Up
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleSubmit} className="space-y-3">
            {/* Full Name */}
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Full Name
                </label>
                <div className="relative">
                  <User className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Alex Morgan"
                    disabled={isLoading}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-card)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                  />
                </div>
              </div>
            )}

            {/* Email */}
            <div>
              <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="alex@zeitplan.ai"
                  disabled={isLoading}
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-card)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                />
              </div>
            </div>

            {/* Password */}
            {mode !== 'forgot' && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-medium text-[var(--text-secondary)]">
                    Password
                  </label>

                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => setMode('forgot')}
                      disabled={isLoading}
                      className="text-[11px] text-[var(--accent)] hover:underline cursor-pointer"
                    >
                      Forgot?
                    </button>
                  )}
                </div>

                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={isLoading}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-card)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                  />
                </div>
              </div>
            )}

            {/* Confirm Password */}
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-medium text-[var(--text-secondary)] mb-1">
                  Confirm Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={isLoading}
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-[var(--border)] bg-[var(--surface-card)] text-xs sm:text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--accent)] transition-colors"
                  />
                </div>
              </div>
            )}

            {/* Remember Me */}
            {mode === 'login' && (
              <div className="flex items-center justify-between pt-0.5">
                <label className="flex items-center gap-2 text-xs text-[var(--text-secondary)] cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={rememberMe}
                    onChange={(e) => setRememberMe(e.target.checked)}
                    disabled={isLoading}
                    className="w-3.5 h-3.5 rounded accent-[var(--accent)] cursor-pointer"
                  />
                  <span>Remember me</span>
                </label>
              </div>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full mt-2 py-2.5 px-4 rounded-xl bg-[var(--accent)] hover:opacity-90 active:scale-[0.99] text-[var(--accent-text)] text-xs sm:text-sm font-medium transition-all flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <span>
                {isLoading
                  ? 'Authenticating...'
                  : mode === 'login'
                    ? 'Sign In'
                    : mode === 'signup'
                      ? 'Create Account'
                      : 'Send Reset Link'}
              </span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </form>

          {/* Demo Login */}
          <div className="pt-3 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={handleDemoInstantLogin}
              disabled={isLoading}
              className="w-full py-2 px-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] text-xs font-medium text-[var(--text-primary)] hover:bg-[var(--border)] transition-colors flex items-center justify-center gap-2 cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              <span>
                {isLoading ? 'Authenticating...' : '1-Click Demo Login'}
              </span>
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
};