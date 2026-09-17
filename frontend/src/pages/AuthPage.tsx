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

        navigate('/', { replace: true });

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

        navigate('/', { replace: true });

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

      navigate('/', { replace: true });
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

      {/* ShapeGrid Animated Background Layer */}
      <div className="absolute inset-0 z-0">
        <ShapeGrid 
          speed={0.12} 
          squareSize={40}
          direction='diagonal'
          borderColor='#fff'
          hoverFillColor='#222'
          shape='square'
          hoverTrailAmount={5}
        />
      </div>

      {/* Dark Overlay Layer to Mute & Darken Background Scene */}
      <div className="login-background-overlay" />

      {/* Ambient Dark-Purple Accents for ZeitPlan Identity */}
      <div className="absolute top-[-10%] left-[-10%] w-[500px] h-[500px] bg-[var(--accent-soft)] rounded-full blur-[120px] pointer-events-none z-[1]" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[500px] h-[500px] bg-[var(--accent-soft)] rounded-full blur-[120px] pointer-events-none z-[1]" />

      {/* Login Content */}
      <motion.div
        initial={{
          opacity: 0,
          scale: 0.96,
          y: 14,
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
        className="relative z-10 flex flex-col items-center"
      >

        {/* Brand Header */}
        <div className="text-center mb-6 space-y-1.5 select-none">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-2xl bg-[var(--accent)] text-[var(--accent-text)] shadow-accent-glow mb-1 font-bold">
            <Clock className="w-6 h-6" />
          </div>

          <h1 className="text-3xl font-extrabold font-display text-[var(--text-primary)] tracking-tight">
            ZeitPlan
          </h1>

          <p className="text-sm font-medium text-[var(--text-secondary)] max-w-sm mx-auto leading-relaxed">
            Intelligent planning & adaptive scheduling.
          </p>
        </div>

        {/* Scaled Login Card Container */}
        <div
          className="login-card-scale-wrapper"
          style={{
            width: `${240 * 1.6}px`,
            height: `${360 * 1.6}px`,
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          {/* Exact Glassmorphism Login Card */}
          <div
            className="glass-card"
            style={{
              transform: 'scale(1.6)',
              transformOrigin: 'top center',
            }}
          >
            <div className="h-full w-full overflow-y-auto no-scrollbar p-3.5 flex flex-col justify-between relative z-[1]">

              {/* Login Heading & Mode Switcher */}
              <div>
                <div className="text-center mb-1.5">
                  <h2 className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)]">
                    {mode === 'login'
                      ? 'Sign In'
                      : mode === 'signup'
                        ? 'Create Account'
                        : 'Reset Password'}
                  </h2>
                </div>

              {/* Mode Switcher */}
              <div className="flex items-center rounded-xl bg-[rgba(15,10,23,0.7)] p-0.5 border border-[rgba(255,255,255,0.14)] text-[10px] font-bold mb-2">
                <button
                  type="button"
                  onClick={() => setMode('login')}
                  disabled={isLoading}
                  className={`flex-1 py-1 text-center rounded-lg transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                    mode === 'login'
                      ? 'bg-[var(--accent)] text-white shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Sign In
                </button>

                <button
                  type="button"
                  onClick={() => setMode('signup')}
                  disabled={isLoading}
                  className={`flex-1 py-1 text-center rounded-lg transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                    mode === 'signup'
                      ? 'bg-[var(--accent)] text-white shadow-xs'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Sign Up
                </button>
              </div>
            </div>

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-2">

              {/* Full Name */}
              {mode === 'signup' && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-0.5">
                    Full Name
                  </label>

                  <div className="relative">
                    <User className="w-3.5 h-3.5 text-[var(--accent)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />

                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Alex S."
                      disabled={isLoading}
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-xl glass-input text-white text-xs bg-[rgba(15,10,23,0.7)]! border-[rgba(139,124,246,0.4)]! focus:border-[var(--accent)]!"
                    />
                  </div>
                </div>
              )}

              {/* Email */}
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-0.5">
                  Email Address
                </label>

                <div className="relative">
                  <Mail className="w-3.5 h-3.5 text-[var(--accent)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />

                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="alex@zeitplan.ai"
                    disabled={isLoading}
                    className="w-full pl-8 pr-2.5 py-1.5 rounded-xl glass-input text-white text-xs bg-[rgba(15,10,23,0.7)]! border-[rgba(139,124,246,0.4)]! focus:border-[var(--accent)]!"
                  />
                </div>
              </div>

              {/* Password */}
              {mode !== 'forgot' && (
                <div>
                  <div className="flex items-center justify-between mb-0.5">
                    <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)]">
                      Password
                    </label>

                    {mode === 'login' && (
                      <button
                        type="button"
                        onClick={() => setMode('forgot')}
                        disabled={isLoading}
                        className="text-[9px] font-semibold text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
                      >
                        Forgot?
                      </button>
                    )}
                  </div>

                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-[var(--accent)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />

                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      disabled={isLoading}
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-xl glass-input text-white text-xs bg-[rgba(15,10,23,0.7)]! border-[rgba(139,124,246,0.4)]! focus:border-[var(--accent)]!"
                    />
                  </div>
                </div>
              )}

              {/* Confirm Password */}
              {mode === 'signup' && (
                <div>
                  <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-0.5">
                    Confirm Password
                  </label>

                  <div className="relative">
                    <Lock className="w-3.5 h-3.5 text-[var(--accent)] absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />

                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) =>
                        setConfirmPassword(e.target.value)
                      }
                      placeholder="••••••••"
                      disabled={isLoading}
                      className="w-full pl-8 pr-2.5 py-1.5 rounded-xl glass-input text-white text-xs bg-[rgba(15,10,23,0.7)]! border-[rgba(139,124,246,0.4)]! focus:border-[var(--accent)]!"
                    />
                  </div>
                </div>
              )}

              {/* Remember Me */}
              {mode === 'login' && (
                <div className="flex items-center justify-between pt-0.5">
                  <label className="flex items-center gap-1.5 text-[10px] font-medium text-[var(--text-secondary)] cursor-pointer select-none">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) =>
                        setRememberMe(e.target.checked)
                      }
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
                className="w-full mt-1.5 py-2 px-3 rounded-xl bg-gradient-to-r from-[var(--accent-primary-start)] to-[var(--accent-primary-end)] hover:brightness-110 active:scale-[0.98] text-white text-xs font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-accent-sm disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <span className="truncate">
                  {isLoading
                    ? 'Authenticating...'
                    : mode === 'login'
                      ? 'Sign In'
                      : mode === 'signup'
                        ? 'Create Workspace'
                        : 'Send Reset Link'}
                </span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              </button>

            </form>

            {/* Demo Login */}
            <div className="pt-2 border-t border-[rgba(255,255,255,0.15)] mt-1.5">
              <button
                type="button"
                onClick={handleDemoInstantLogin}
                disabled={isLoading}
                className="w-full py-1.5 px-2 rounded-xl bg-[rgba(139,124,246,0.22)] border border-[var(--border-accent)] text-[10px] font-bold text-[var(--accent-text)] hover:bg-[rgba(139,124,246,0.32)] transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs disabled:opacity-50 disabled:cursor-not-allowed whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />

                <span className="truncate">
                  {isLoading
                    ? 'Authenticating...'
                    : '1-Click Demo Login'}
                </span>
              </button>
            </div>

          </div>
        </div>
      </div>
    </motion.div>
  </div>
);
};