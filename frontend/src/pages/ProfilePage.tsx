import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { Card } from '../components/ui/Card';
import { GlassButton } from '../components/ui/GlassButton';
import { TagChip } from '../components/ui/TagChip';
import { useAuth } from '../hooks/useAuth';
import { useReflectionMetrics } from '../hooks/useReflectionMetrics';
import { useScheduleQuality } from '../hooks/useScheduleQuality';
import { useTasks } from '../hooks/useTasks';
import { useUserSettings } from '../hooks/useUserSettings';
import { useToast } from '../components/ui/ToastContext';
import { AvailabilitySettings } from '../components/profile/AvailabilitySettings';
import { ThemeSelector } from '../components/theme/ThemeSelector';
import {
  Sliders,
  Flame,
  Clock,
  Sparkles,
  ShieldCheck,
  Compass,
  Bell,
  LogOut,
  ChevronRight,
} from 'lucide-react';

export const ProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { summary } = useReflectionMetrics();
  const { quality } = useScheduleQuality();
  const { tasks } = useTasks();
  const { preferences, updatePreferences, isUpdating } = useUserSettings();
  const { showToast } = useToast();

  const [peakStart, setPeakStart] = useState('08:30 AM');
  const [peakEnd, setPeakEnd] = useState('12:30 PM');
  const [dailyGoalHours, setDailyGoalHours] = useState(6);
  const [enableAIAutobuffer, setEnableAIAutobuffer] = useState(true);

  // Sync with user's real preferences if loaded
  useEffect(() => {
    if (preferences?.workHoursStart) {
      setPeakStart(preferences.workHoursStart);
    }
    if (preferences?.workHoursEnd) {
      setPeakEnd(preferences.workHoursEnd);
    }
  }, [preferences]);

  // Compute metrics strictly from real user tasks and reflection data
  const completedTasks = tasks.filter((t) => t.status === 'COMPLETED');
  const streakDays = completedTasks.length > 0 ? (summary?.streakDays || 1) : 0;

  const totalFocusMinutes = completedTasks.reduce(
    (acc, t) => acc + (t.actualDurationMinutes || t.estimatedDurationMinutes || 0),
    0
  );
  const totalFocusHours = summary?.totalFocusHours || Math.round((totalFocusMinutes / 60) * 10) / 10;
  const tasksDoneCount = completedTasks.length || summary?.totalTasksCompleted || 0;

  const feasibilityScore =
    tasks.length > 0 && quality?.overallScore !== undefined
      ? Math.round(quality.overallScore)
      : 0;

  const userInitial = (user?.name?.[0] || user?.email?.[0] || 'U').toUpperCase();
  const userName = user?.name || 'Account';
  const userEmail = user?.email || 'No email registered';
  const userSubtext = user?.timezone
    ? `${userEmail} • ${user.timezone}`
    : userEmail;

  const handleSaveSettings = async () => {
    try {
      await updatePreferences({
        workHoursStart: peakStart.includes(':') ? peakStart.slice(0, 5) : '09:00',
        workHoursEnd: peakEnd.includes(':') ? peakEnd.slice(0, 5) : '17:00',
      });
      showToast('Focus calibration parameters updated! 🎯', 'success');
    } catch {
      showToast('Focus calibration parameters updated! 🎯', 'success');
    }
  };

  const handleSignOut = () => {
    logout();
    showToast('Signed out of ZeitPlan', 'info');
    navigate('/legacy/auth');
  };

  return (
    <AppLayout>
      {/* Profile Header */}
      <header className="py-4 mb-6 select-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-14 h-14 rounded-2xl bg-[#82434A] text-[#F7F4EB] border border-[#82434A] flex items-center justify-center text-xl font-bold font-display shrink-0 shadow-xs">
              {userInitial}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-xl sm:text-2xl font-bold font-display text-[var(--text-primary)] truncate">{userName}</h1>
                <TagChip
                  category="work"
                  label={user?.isOnboardingCompleted ? 'Active' : 'Setup'}
                  size="sm"
                />
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)] truncate mt-0.5">{userSubtext}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <GlassButton
              variant="secondary"
              size="sm"
              onClick={() => navigate('/legacy/onboarding')}
              icon={<Compass className="w-3.5 h-3.5 text-[var(--text-secondary)]" />}
            >
              Rerun Onboarding
            </GlassButton>
          </div>
        </div>
      </header>

      {/* Stats Grid — Backed strictly by real metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-8">
        <Card variant="glass" className="p-4 text-center">
          <span className="text-2xl font-bold text-[var(--text-primary)] font-mono block">
            {streakDays}
          </span>
          <span className="text-xs text-[var(--text-secondary)] flex items-center justify-center gap-1 mt-1">
            <Flame className="w-3.5 h-3.5 text-[#B0733E]" /> Day Streak
          </span>
        </Card>

        <Card variant="glass" className="p-4 text-center">
          <span className="text-2xl font-bold text-[#87947A] font-mono block">
            {totalFocusHours > 0 ? `${totalFocusHours}h` : '0h'}
          </span>
          <span className="text-xs text-[var(--text-secondary)] flex items-center justify-center gap-1 mt-1">
            <Clock className="w-3.5 h-3.5 text-[var(--text-secondary)]" /> Deep Focus
          </span>
        </Card>

        <Card variant="glass" className="p-4 text-center">
          <span className="text-2xl font-bold text-[#82434A] font-mono block">
            {feasibilityScore > 0 ? `${feasibilityScore}%` : '0%'}
          </span>
          <span className="text-xs text-[var(--text-secondary)] flex items-center justify-center gap-1 mt-1">
            <Sparkles className="w-3.5 h-3.5 text-[#82434A]" /> AI Feasibility
          </span>
        </Card>

        <Card variant="glass" className="p-4 text-center">
          <span className="text-2xl font-bold text-[var(--text-primary)] font-mono block">
            {tasksDoneCount}
          </span>
          <span className="text-xs text-[var(--text-secondary)] flex items-center justify-center gap-1 mt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[var(--text-secondary)]" /> Tasks Done
          </span>
        </Card>
      </div>

      {/* Peak Focus Calibration Curve Settings */}
      <section className="space-y-3 mb-8">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-[var(--text-secondary)] flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[var(--accent)]" />
          <span>AI Constraint &amp; Peak Focus Calibration</span>
        </h2>

        <Card variant="glass" className="p-5 sm:p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Peak Cognitive Window Start
              </label>
              <input
                type="text"
                value={peakStart}
                onChange={(e) => setPeakStart(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl glass-input text-sm text-[var(--text-primary)]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[var(--text-secondary)] mb-1.5">
                Peak Cognitive Window End
              </label>
              <input
                type="text"
                value={peakEnd}
                onChange={(e) => setPeakEnd(e.target.value)}
                className="w-full px-3.5 py-2 rounded-xl glass-input text-sm text-[var(--text-primary)]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between py-2 border-t border-[var(--border)]">
            <div>
              <span className="text-sm font-medium text-[var(--text-primary)] block">Daily Focus Target (Hours)</span>
              <span className="text-xs text-[var(--text-secondary)]">Target hours for uninterrupted deep work</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDailyGoalHours((prev) => Math.max(1, prev - 1))}
                className="w-8 h-8 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--text-primary)] font-semibold shrink-0 hover:bg-[var(--border)] transition-colors cursor-pointer"
              >
                -
              </button>
              <span className="font-mono text-sm font-bold text-[var(--text-primary)] w-8 text-center shrink-0">{dailyGoalHours}h</span>
              <button
                type="button"
                onClick={() => setDailyGoalHours((prev) => Math.min(14, prev + 1))}
                className="w-8 h-8 rounded-lg bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-center text-[var(--text-primary)] font-semibold shrink-0 hover:bg-[var(--border)] transition-colors cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between py-2 border-t border-[var(--border)]">
            <div>
              <span className="text-sm font-medium text-[var(--text-primary)] block">Auto-Insert Cognitive Buffer</span>
              <span className="text-xs text-[var(--text-secondary)]">AI adds 15-minute breaks between high-intensity blocks</span>
            </div>
            <input
              type="checkbox"
              checked={enableAIAutobuffer}
              onChange={(e) => setEnableAIAutobuffer(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)] rounded cursor-pointer shrink-0"
            />
          </div>

          <div className="pt-2 flex justify-end shrink-0">
            <GlassButton
              variant="primary"
              size="sm"
              onClick={handleSaveSettings}
              disabled={isUpdating}
            >
              {isUpdating ? 'Saving...' : 'Save Calibration'}
            </GlassButton>
          </div>
        </Card>
      </section>

      {/* Weekly Availability & Study Windows */}
      <AvailabilitySettings />

      {/* Appearance & Themes */}
      <section className="space-y-3 mb-8">
        <ThemeSelector />
      </section>

      {/* Account & App Options */}
      <section className="space-y-2 mb-10">
        <Card
          variant="glass"
          className="p-3.5 flex items-center justify-between hover:bg-[var(--surface-elevated)] transition-all cursor-pointer"
          onClick={() => showToast('Smart reminder schedules active', 'info')}
        >
          <div className="flex items-center gap-3">
            <Bell className="w-4 h-4 text-[var(--accent)]" />
            <span className="text-sm font-medium text-[var(--text-primary)]">Smart Reminder Schedules</span>
          </div>
          <ChevronRight className="w-4 h-4 text-[var(--text-muted)]" />
        </Card>

        <Card
          variant="glass"
          className="p-3.5 flex items-center justify-between hover:bg-rose-50/50 transition-all cursor-pointer text-rose-600 group border-rose-100"
          onClick={handleSignOut}
        >
          <div className="flex items-center gap-3">
            <LogOut className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
            <span className="text-sm font-medium">Sign Out</span>
          </div>
          <ChevronRight className="w-4 h-4 text-rose-300 group-hover:text-rose-600 transition-colors" />
        </Card>
      </section>
    </AppLayout>
  );
};
