import React from 'react';
import { Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ToastProvider } from './components/ui/ToastContext';
import { OnboardingPage } from './pages/OnboardingPage';
import { HomePage } from './pages/HomePage';
import { PlannerPage } from './pages/PlannerPage';
import { GoalsTasksPage } from './pages/GoalsTasksPage';
import { AssistantPage } from './pages/AssistantPage';
import { CoursesPage } from './pages/CoursesPage';
import { ReflectionPage } from './pages/ReflectionPage';
import { ProfilePage } from './pages/ProfilePage';
import { AuthPage } from './pages/AuthPage';

import { useAuth } from './hooks/useAuth';
import { Sparkles } from 'lucide-react';

const AuthLoadingScreen: React.FC = () => (
  <div className="min-h-screen bg-[var(--bg-base)] flex flex-col items-center justify-center p-6 text-[var(--text-primary)]">
    <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)] flex items-center justify-center mb-4 shadow-sm">
      <Sparkles className="w-6 h-6 animate-spin" />
    </div>
    <p className="text-sm font-medium text-[var(--text-secondary)]">Loading your ZeitPlan workspace...</p>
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

import { MetisShell } from './components/metis/layout';

// Placeholder for screens pending implementation in subsequent phases
const MetisPlaceholderScreen: React.FC<{ title: string; phase: string }> = ({ title, phase }) => (
  <MetisShell isChatPage={title === 'AI Chat'}>
    <div className="space-y-4">
      <h1 className="text-[28px] leading-[36px] font-semibold text-[#1A1C1C] tracking-tight">
        {title}
      </h1>
      <p className="text-[15px] leading-[24px] text-[#5E5E5E]">
        This screen is scheduled for implementation in {phase}. The Metis App Shell (fixed 240px sidebar, 56px header, responsive drawer, and typography) is active.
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
              0. AUTHENTICATION ROUTES (Public only)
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
              2. METIS ROUTES (Phase 1a Shell + Phase 2-9 Screens)
              ======================================================== */}
          <Route path="/shell" element={<ProtectedRoute><MetisPlaceholderScreen title="App Shell Preview" phase="Phase 1a (Complete)" /></ProtectedRoute>} />
          <Route path="/new-task" element={<ProtectedRoute><MetisPlaceholderScreen title="New Task" phase="Phase 3" /></ProtectedRoute>} />
          <Route path="/plan" element={<ProtectedRoute><MetisPlaceholderScreen title="Plan" phase="Phase 4" /></ProtectedRoute>} />
          <Route path="/stats" element={<ProtectedRoute><MetisPlaceholderScreen title="Stats" phase="Phase 5" /></ProtectedRoute>} />
          <Route path="/learned" element={<ProtectedRoute><MetisPlaceholderScreen title="What Metis learned" phase="Phase 7" /></ProtectedRoute>} />

          {/* ========================================================
              3. PRIMARY ROUTES (Legacy until replaced in Phases 2, 6, 8, 9)
              ======================================================== */}
          <Route path="/" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="/today" element={<Navigate to="/" replace />} />

          <Route path="/tasks" element={<ProtectedRoute><GoalsTasksPage /></ProtectedRoute>} />
          <Route path="/goals" element={<ProtectedRoute><GoalsTasksPage /></ProtectedRoute>} />
          <Route path="/goals-tasks" element={<ProtectedRoute><GoalsTasksPage /></ProtectedRoute>} />

          <Route path="/planner" element={<ProtectedRoute><PlannerPage /></ProtectedRoute>} />
          <Route path="/calendar" element={<Navigate to="/planner" replace />} />
          <Route path="/schedule" element={<Navigate to="/planner" replace />} />

          <Route path="/assistant" element={<ProtectedRoute><AssistantPage /></ProtectedRoute>} />
          <Route path="/ai" element={<Navigate to="/assistant" replace />} />
          <Route path="/chat" element={<Navigate to="/assistant" replace />} />
          <Route path="/replan" element={<Navigate to="/assistant" replace />} />

          <Route path="/courses" element={<ProtectedRoute><CoursesPage /></ProtectedRoute>} />
          <Route path="/reflection" element={<ProtectedRoute><ReflectionPage /></ProtectedRoute>} />

          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/settings" element={<Navigate to="/profile" replace />} />

          {/* ========================================================
              4. LEGACY ROUTE GROUP (/legacy/* preserved until Phase 10)
              ======================================================== */}
          <Route path="/legacy" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
          <Route path="/legacy/home" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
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
