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

export const App: React.FC = () => {
  const location = useLocation();

  return (
    <ToastProvider>
      <AnimatePresence mode="wait">
        <Routes location={location} key={location.pathname}>
          {/* 0. Authentication Routes (Public only) */}
          <Route path="/auth" element={<PublicOnlyRoute><AuthPage /></PublicOnlyRoute>} />
          <Route path="/login" element={<PublicOnlyRoute><AuthPage /></PublicOnlyRoute>} />
          <Route path="/signup" element={<PublicOnlyRoute><AuthPage /></PublicOnlyRoute>} />

          {/* 1. Onboarding / Welcome Survey Flow (Protected) */}
          <Route path="/onboarding" element={<ProtectedRoute><OnboardingPage /></ProtectedRoute>} />
          <Route path="/welcome" element={<Navigate to="/onboarding" replace />} />

          {/* 2. Home / Dashboard (Protected) */}
          <Route path="/" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
          <Route path="/dashboard" element={<Navigate to="/" replace />} />
          <Route path="/home" element={<Navigate to="/" replace />} />
          <Route path="/today" element={<Navigate to="/" replace />} />

          {/* 3. Tasks & Goals (Protected) */}
          <Route path="/tasks" element={<ProtectedRoute><GoalsTasksPage /></ProtectedRoute>} />
          <Route path="/goals" element={<ProtectedRoute><GoalsTasksPage /></ProtectedRoute>} />
          <Route path="/goals-tasks" element={<ProtectedRoute><GoalsTasksPage /></ProtectedRoute>} />

          {/* 4. Schedule / Calendar (Protected) */}
          <Route path="/planner" element={<ProtectedRoute><PlannerPage /></ProtectedRoute>} />
          <Route path="/calendar" element={<Navigate to="/planner" replace />} />
          <Route path="/schedule" element={<Navigate to="/planner" replace />} />

          {/* 5. AI Chat / Assistant (Protected) */}
          <Route path="/assistant" element={<ProtectedRoute><AssistantPage /></ProtectedRoute>} />
          <Route path="/ai" element={<Navigate to="/assistant" replace />} />
          <Route path="/chat" element={<Navigate to="/assistant" replace />} />
          <Route path="/replan" element={<Navigate to="/assistant" replace />} />

          {/* 6. Courses (Protected, not primary nav) */}
          <Route path="/courses" element={<ProtectedRoute><CoursesPage /></ProtectedRoute>} />

          {/* 7. Reflection (Protected, not primary nav) */}
          <Route path="/reflection" element={<ProtectedRoute><ReflectionPage /></ProtectedRoute>} />

          {/* 7. Profile & Settings (Protected) */}
          <Route path="/profile" element={<ProtectedRoute><ProfilePage /></ProtectedRoute>} />
          <Route path="/settings" element={<Navigate to="/profile" replace />} />

          {/* Fallback */}
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </AnimatePresence>
    </ToastProvider>
  );
};

export default App;
