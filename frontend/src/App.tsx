import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ToastProvider } from './components/ui/ToastContext';
import { OnboardingPage } from './pages/OnboardingPage';
import { HomePage as LegacyHomePage } from './pages/HomePage';
import { PlannerPage } from './pages/PlannerPage';
import { GoalsTasksPage } from './pages/GoalsTasksPage';
import { AssistantPage } from './pages/AssistantPage';
import { CoursesPage } from './pages/CoursesPage';
import { ReflectionPage } from './pages/ReflectionPage';
import { ProfilePage } from './pages/ProfilePage';
import { AuthPage } from './pages/AuthPage';

import { useAuth } from './hooks/useAuth';
import { Sparkles } from 'lucide-react';
import { MetisShell } from './components/metis/layout';
import { HomePage } from './pages/metis/HomePage';
import { NewTaskPage } from './pages/metis/NewTaskPage';
import { PlanPage } from './pages/metis/PlanPage';
import { StatsPage } from './pages/metis/StatsPage';
import { GoalsPage } from './pages/metis/GoalsPage';
import { NewGoalPage } from './pages/metis/NewGoalPage';
import { LearnedPage } from './pages/metis/LearnedPage';
import { ChatPage } from './pages/metis/ChatPage';

const ComponentsPreview = import.meta.env.DEV
  ? React.lazy(() =>
      import('./pages/metis/ComponentsPreview').then((m) => ({ default: m.ComponentsPreview }))
    )
  : null;

const AuthLoadingScreen: React.FC = () => (
  <div className="min-h-screen bg-[var(--bg-base)] flex flex-col items-center justify-center p-6 text-[var(--text-primary)]">
    <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)] flex items-center justify-center mb-4 shadow-sm">
      <Sparkles className="w-6 h-6 animate-spin" />
    </div>
    <p className="text-sm font-medium text-[var(--text-secondary)]">Loading your workspace...</p>
  </div>
);

const ProtectedRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();
  const location = useLocation();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" state={{ from: location }} replace />;
  }

  return children;
};

const PublicOnlyRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return <AuthLoadingScreen />;
  }

  if (isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  return children;
};

/**
 * MetisRoute Guard:
 * Normal operation in production: wraps routes in ProtectedRoute.
 * Dev preview: if import.meta.env.DEV is true AND VITE_METIS_PREVIEW is 'true',
 * allows direct preview of Metis screens using thin mock adapters without backend auth.
 * In production build, import.meta.env.DEV is false and the dev branch is eliminated by dead-code elimination.
 */
const MetisRoute: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  if (
    import.meta.env.DEV &&
    String(import.meta.env.VITE_METIS_PREVIEW || '').trim().toLowerCase() === 'true'
  ) {
    return children;
  }
  return <ProtectedRoute>{children}</ProtectedRoute>;
};

// Placeholder for Metis screens pending implementation in subsequent phases
const MetisPlaceholderScreen: React.FC<{ title: string; phase: string }> = ({ title, phase }) => (
  <MetisShell isChatPage={title === 'AI Chat'}>
    <div className="space-y-4">
      <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text tracking-tight">
        {title}
      </h1>
      <p className="text-[15px] leading-[24px] text-metis-text-secondary">
        Coming in {phase}. The Metis App Shell (fixed 240px sidebar, 56px header, responsive Radix drawer, accessible user menu, and typography) is active.
      </p>
    </div>
  </MetisShell>
);

export const App: React.FC = () => {
  const location = useLocation();

  return (
    <ToastProvider>
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          {/* ========================================================
              0. AUTHENTICATION (Public only)
              ======================================================== */}
          <Route path="/auth" element={<PublicOnlyRoute><AuthPage /></PublicOnlyRoute>} />
          <Route path="/login" element={<PublicOnlyRoute><AuthPage /></PublicOnlyRoute>} />
          <Route path="/signup" element={<PublicOnlyRoute><AuthPage /></PublicOnlyRoute>} />

          {/* ========================================================
              1. ONBOARDING (Protected)
              ======================================================== */}
          <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
          <Route path="/welcome" element={<Navigate to="/onboarding" replace />} />

          {/* ========================================================
              2. NEW METIS SCREENS (Guarded by MetisRoute)
              ======================================================== */}
          <Route path="/" element={<MetisRoute><HomePage /></MetisRoute>} />
          <Route path="/new-task" element={<MetisRoute><NewTaskPage /></MetisRoute>} />
          <Route path="/plan" element={<MetisRoute><PlanPage /></MetisRoute>} />
          <Route path="/stats" element={<MetisRoute><StatsPage /></MetisRoute>} />
          <Route path="/goals" element={<MetisRoute><GoalsPage /></MetisRoute>} />
          <Route path="/goals/new" element={<MetisRoute><NewGoalPage /></MetisRoute>} />
          <Route path="/learned" element={<MetisRoute><LearnedPage /></MetisRoute>} />
          <Route path="/chat" element={<MetisRoute><ChatPage /></MetisRoute>} />
          <Route path="/settings" element={<MetisRoute><MetisPlaceholderScreen title="Settings" phase="Phase 9" /></MetisRoute>} />

          {/* Dev-only shell and components preview routes */}
          {import.meta.env.DEV && ComponentsPreview && (
            <>
              <Route
                path="/shell"
                element={
                  <React.Suspense fallback={null}>
                    <ComponentsPreview />
                  </React.Suspense>
                }
              />
              <Route
                path="/dev/components"
                element={
                  <React.Suspense fallback={null}>
                    <ComponentsPreview />
                  </React.Suspense>
                }
              />
            </>
          )}

          {/* ========================================================
              3. ALIASES FOR BACKWARD COMPATIBILITY
              ======================================================== */}
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="/today" element={<Navigate to="/" replace />} />
          <Route path="/planner" element={<Navigate to="/plan" replace />} />
          <Route path="/calendar" element={<Navigate to="/plan" replace />} />
          <Route path="/schedule" element={<Navigate to="/plan" replace />} />
          <Route path="/tasks" element={<Navigate to="/goals" replace />} />
          <Route path="/goals-tasks" element={<Navigate to="/goals" replace />} />
          <Route path="/assistant" element={<Navigate to="/chat" replace />} />
          <Route path="/ai" element={<Navigate to="/chat" replace />} />
          <Route path="/replan" element={<Navigate to="/chat" replace />} />
          <Route path="/profile" element={<Navigate to="/settings" replace />} />
          <Route path="/reflection" element={<Navigate to="/stats" replace />} />

          {/* Courses stays in legacy until Phase 10 decision */}
          <Route path="/courses" element={<ProtectedRoute><CoursesPage /></ProtectedRoute>} />

          {/* ========================================================
              4. LEGACY ROUTE GROUP (/legacy/* preserved until Phase 10)
              ======================================================== */}
          <Route path="/legacy" element={<ProtectedRoute><LegacyHomePage /></ProtectedRoute>} />
          <Route path="/legacy/home" element={<ProtectedRoute><LegacyHomePage /></ProtectedRoute>} />
          <Route path="/legacy/planner" element={<ProtectedRoute><PlannerPage /></ProtectedRoute>} />
          <Route path="/legacy/goals" element={<ProtectedRoute><GoalsTasksPage /></ProtectedRoute>} />
          <Route path="/legacy/tasks" element={<ProtectedRoute><GoalsTasksPage /></ProtectedRoute>} />
          <Route path="/legacy/assistant" element={<ProtectedRoute><AssistantPage /></ProtectedRoute>} />
          <Route path="/legacy/chat" element={<ProtectedRoute><AssistantPage /></ProtectedRoute>} />
          <Route path="/legacy/courses" element={<ProtectedRoute><CoursesPage /></ProtectedRoute>} />
          <Route path="/legacy/reflection" element={<ProtectedRoute><ReflectionPage /></ProtectedRoute>} />
          <Route path="/legacy/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/legacy/settings" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/legacy/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
          <Route path="/legacy/auth" element={<PublicOnlyRoute><AuthPage /></PublicOnlyRoute>} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </ToastProvider>
  );
};

export default App;
