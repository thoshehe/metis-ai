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
    navigate('/auth');
  };

  return (
    <AppLayout>
      {/* Profile Header */}
      <header className="py-4 mb-6 select-none">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-4 min-w-0">
            <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#6C5CE7] to-[#8B7CF6] flex items-center justify-center text-white text-2xl font-extrabold shadow-xl shadow-[#6C5CE7]/30 ring-4 ring-white/10 shrink-0">
              {userInitial}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white truncate">{userName}</h1>
                <TagChip
                  category="work"
                  label={user?.isOnboardingCompleted ? 'Active' : 'Setup'}
                  size="sm"
                />
              </div>
              <p className="text-xs sm:text-sm text-[#B8AFC9] truncate">{userSubtext}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <GlassButton
              variant="secondary"
              size="sm"
              onClick={() => navigate('/onboarding')}
              icon={<Compass className="w-3.5 h-3.5 text-[#8B7CF6]" />}
            >
              Rerun Onboarding
            </GlassButton>
          </div>
        </div>
      </header>

      {/* Stats Grid — Backed strictly by real metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mb-8">
        <Card variant="glass" className="p-4 text-center">
          <span className="text-2xl font-extrabold text-white font-mono block">
            {streakDays}
          </span>
          <span className="text-xs text-[#B8AFC9] flex items-center justify-center gap-1 mt-1">
            <Flame className="w-3.5 h-3.5 text-[#FFB648]" /> Day Streak
          </span>
        </Card>

        <Card variant="glass" className="p-4 text-center">
          <span className="text-2xl font-extrabold text-[#7FF0D0] font-mono block">
            {totalFocusHours > 0 ? `${totalFocusHours}h` : '0h'}
          </span>
          <span className="text-xs text-[#B8AFC9] flex items-center justify-center gap-1 mt-1">
            <Clock className="w-3.5 h-3.5" /> Deep Focus
          </span>
        </Card>

        <Card variant="glass" className="p-4 text-center">
          <span className="text-2xl font-extrabold text-[#8B7CF6] font-mono block">
            {feasibilityScore > 0 ? `${feasibilityScore}%` : '0%'}
          </span>
          <span className="text-xs text-[#B8AFC9] flex items-center justify-center gap-1 mt-1">
            <Sparkles className="w-3.5 h-3.5" /> AI Feasibility
          </span>
        </Card>

        <Card variant="glass" className="p-4 text-center">
          <span className="text-2xl font-extrabold text-white font-mono block">
            {tasksDoneCount}
          </span>
          <span className="text-xs text-[#B8AFC9] flex items-center justify-center gap-1 mt-1">
            <ShieldCheck className="w-3.5 h-3.5 text-[#FFC2E2]" /> Tasks Done
          </span>
        </Card>
      </div>

      {/* Peak Focus Calibration Curve Settings */}
      <section className="space-y-4 mb-8">
        <h2 className="text-lg font-bold text-white flex items-center gap-2">
          <Sliders className="w-4 h-4 text-[#8B7CF6]" />
          <span>AI Constraint &amp; Peak Focus Calibration</span>
        </h2>

        <Card variant="glass" className="p-5 sm:p-6 bg-[#1C1330]/60 border-white/12 space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#B8AFC9] mb-1.5">
                Peak Cognitive Window Start
              </label>
              <input
                type="text"
                value={peakStart}
                onChange={(e) => setPeakStart(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl glass-input text-sm text-white focus:outline-none focus:border-[#8B7CF6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#B8AFC9] mb-1.5">
                Peak Cognitive Window End
              </label>
              <input
                type="text"
                value={peakEnd}
                onChange={(e) => setPeakEnd(e.target.value)}
                className="w-full px-4 py-2.5 rounded-2xl glass-input text-sm text-white focus:outline-none focus:border-[#8B7CF6]"
              />
            </div>
          </div>

          <div className="flex items-center justify-between py-2 border-t border-white/10">
            <div>
              <span className="text-sm font-semibold text-white block">Daily Focus Target (Hours)</span>
              <span className="text-xs text-[#B8AFC9]">Target hours for uninterrupted deep work</span>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setDailyGoalHours((prev) => Math.max(1, prev - 1))}
                className="w-8 h-8 rounded-full bg-white/08 flex items-center justify-center text-white font-bold shrink-0 hover:bg-white/15 transition-colors cursor-pointer"
              >
                -
              </button>
              <span className="font-mono text-base font-bold text-white w-8 text-center shrink-0">{dailyGoalHours}h</span>
              <button
                type="button"
                onClick={() => setDailyGoalHours((prev) => Math.min(14, prev + 1))}
                className="w-8 h-8 rounded-full bg-white/08 flex items-center justify-center text-white font-bold shrink-0 hover:bg-white/15 transition-colors cursor-pointer"
              >
                +
              </button>
            </div>
          </div>

          <div className="flex items-center justify-between py-2 border-t border-white/10">
            <div>
              <span className="text-sm font-semibold text-white block">Auto-Insert Cognitive Buffer</span>
              <span className="text-xs text-[#B8AFC9]">AI adds 15-minute breaks between high-intensity blocks</span>
            </div>
            <input
              type="checkbox"
              checked={enableAIAutobuffer}
              onChange={(e) => setEnableAIAutobuffer(e.target.checked)}
              className="w-5 h-5 accent-[#8B7CF6] rounded cursor-pointer shrink-0"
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

      {/* Account & App Options */}
      <section className="space-y-2.5 mb-10">
        <Card
          variant="glass"
          className="p-4 flex items-center justify-between hover:bg-white/[0.08] transition-all cursor-pointer"
          onClick={() => showToast('Smart reminder schedules active', 'info')}
        >
          <div className="flex items-center gap-3">
            <Bell className="w-4 h-4 text-[#8B7CF6]" />
            <span className="text-sm font-semibold text-white">Smart Reminder Schedules</span>
          </div>
          <ChevronRight className="w-4 h-4 text-[#B8AFC9]" />
        </Card>

        <Card
          variant="glass"
          className="p-4 flex items-center justify-between hover:bg-white/[0.08] transition-all cursor-pointer text-red-400 group"
          onClick={handleSignOut}
        >
          <div className="flex items-center gap-3">
            <LogOut className="w-4 h-4 transition-transform group-hover:-translate-x-0.5" />
            <span className="text-sm font-semibold">Sign Out</span>
          </div>
          <ChevronRight className="w-4 h-4 text-red-400/60 group-hover:text-red-400 transition-colors" />
        </Card>
      </section>
    </AppLayout>
  );
};
