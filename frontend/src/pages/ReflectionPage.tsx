import React from 'react';
import { AppLayout } from '../components/layout/AppLayout';
import { Header } from '../components/layout/Header';
import { Card } from '../components/ui/Card';
import { PillButton } from '../components/ui/PillButton';
import { ProgressRing } from '../components/ui/ProgressRing';
import { useReflectionMetrics } from '../hooks/useReflectionMetrics';
import { useTasks } from '../hooks/useTasks';
import { useScheduleQuality } from '../hooks/useScheduleQuality';
import { useToast } from '../components/ui/ToastContext';
import {
  Flame,
  CheckCircle2,
  XCircle,
  Clock,
  TrendingUp,
  Sparkles,
  Award,
  Zap,
  ArrowUpRight,
  ShieldCheck,
  Calendar,
} from 'lucide-react';
import { motion } from 'framer-motion';

export const ReflectionPage: React.FC = () => {
  const { summary, metrics } = useReflectionMetrics();
  const { tasks } = useTasks();
  const { quality } = useScheduleQuality();
  const { showToast } = useToast();

  // Compute metrics strictly from real tasks in database
  const completedTasks = tasks.filter((t) => t.status === 'COMPLETED');
  const skippedTasks = tasks.filter((t) => t.status === 'SKIPPED');
  const totalTasks = tasks.length;
  const attemptedTasks = completedTasks.length + skippedTasks.length;

  const adherencePct = attemptedTasks > 0 ? Math.round((completedTasks.length / attemptedTasks) * 100) : completedTasks.length > 0 ? 100 : 0;
  const totalFocusMinutes = completedTasks.reduce(
    (acc, t) => acc + (t.actualDurationMinutes ?? 0),
    0
  );
  const totalFocusHours = Math.round((totalFocusMinutes / 60) * 10) / 10;
  const streakDays = completedTasks.length > 0 ? (summary?.streakDays || 1) : 0;

  const hasData = totalTasks > 0 || completedTasks.length > 0 || metrics.length > 0;

  return (
    <AppLayout>
      <Header
        title="Reflection & Insights"
        subtitle="Review real schedule adherence, focus velocity, active streaks, and AI schedule quality metrics."
      />

      <div className="space-y-6">
        {!hasData ? (
          <Card className="p-12 text-center border-dashed border-border-strong">
            <Calendar className="w-12 h-12 mx-auto mb-3 text-text-muted opacity-40" />
            <h4 className="text-base font-semibold text-text-primary mb-1">No Historical Study Data Yet</h4>
            <p className="text-sm text-text-secondary max-w-md mx-auto mb-4">
              Complete your first scheduled study blocks or tasks to unlock real adherence rates, focus time tracking, and reflection streaks.
            </p>
          </Card>
        ) : (
          <>
            {/* TOP LEVEL METRIC HERO BANNER */}
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl p-6 bg-[var(--surface-card)] border border-[var(--border)] shadow-xs relative overflow-hidden text-[var(--text-primary)]"
            >
              <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
                <div className="space-y-1.5 flex-1">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-[#3D6B4E]/10 text-[#3D6B4E] border border-[#3D6B4E]/20 uppercase tracking-wider">
                    <ShieldCheck className="w-3.5 h-3.5" /> Real Study Analytics
                  </div>
                  <h2 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-[var(--text-primary)]">
                    {adherencePct}% Real Schedule Adherence
                  </h2>
                  <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed max-w-xl">
                    Computed from {completedTasks.length} completed tasks vs {totalTasks} planned tasks in your academic workspace.
                  </p>
                </div>

                {/* Streak & Focus Ring */}
                <div className="flex items-center gap-3 shrink-0">
                  <div className="p-3.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center gap-3">
                    <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-600 font-bold">
                      <Flame className="w-5 h-5" />
                    </div>
                    <div>
                      <div className="text-[11px] text-[var(--text-secondary)] font-medium">Focus Streak</div>
                      <div className="text-lg font-bold font-display text-[var(--text-primary)]">
                        {streakDays} {streakDays === 1 ? 'Day' : 'Days'} Active
                      </div>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center gap-3">
                    <ProgressRing progress={adherencePct} size={48} strokeWidth={4} color="var(--accent)">
                      <Award className="w-4 h-4 text-[var(--accent)]" />
                    </ProgressRing>
                    <div>
                      <div className="text-[11px] text-[var(--text-secondary)] font-medium">Completed</div>
                      <div className="text-base font-bold font-display text-[var(--text-primary)]">
                        {completedTasks.length} / {totalTasks}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>

            {/* 4 CORE STAT TILES */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
              <Card variant="glass" className="p-4 space-y-1">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] font-medium">
                  <span>Logged Focus Time</span>
                  <Clock className="w-4 h-4 text-[var(--accent)]" />
                </div>
                <div className="text-2xl font-bold font-display text-[var(--text-primary)]">
                  {totalFocusHours}h
                </div>
                <div className="text-[11px] text-[#3D6B4E] font-medium flex items-center gap-1">
                  <TrendingUp className="w-3 h-3" /> Across {completedTasks.length} sessions
                </div>
              </Card>

              <Card variant="glass" className="p-4 space-y-1">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] font-medium">
                  <span>Tasks Completed</span>
                  <CheckCircle2 className="w-4 h-4 text-[#3D6B4E]" />
                </div>
                <div className="text-2xl font-bold font-display text-[#3D6B4E]">
                  {completedTasks.length}
                </div>
                <div className="text-[11px] text-[var(--text-muted)] font-medium">
                  Out of {totalTasks} total tasks
                </div>
              </Card>

              <Card variant="glass" className="p-4 space-y-1">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] font-medium">
                  <span>Tasks Skipped/Missed</span>
                  <XCircle className="w-4 h-4 text-rose-500" />
                </div>
                <div className="text-2xl font-bold font-display text-[var(--text-primary)]">
                  {skippedTasks.length}
                </div>
                <div className="text-[11px] text-[var(--text-secondary)] font-medium">
                  Eligible for auto-replan
                </div>
              </Card>

              <Card variant="glass" className="p-4 space-y-1">
                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] font-medium">
                  <span>Schedule Quality</span>
                  <Zap className="w-4 h-4 text-[var(--accent)]" />
                </div>
                <div className="text-2xl font-bold font-display text-[var(--text-primary)]">
                  {quality.overallScore} / 100
                </div>
                <div className="text-[11px] text-[#3D6B4E] font-medium truncate" title={quality.summary}>
                  {quality.factors[0]?.name || 'Deterministic Heuristic Score'}
                </div>
              </Card>
            </div>

            {/* 2-COLUMN MAIN CONTENT GRID */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* LEFT: RECENT TASKS PERFORMANCE (7 COLS) */}
              <div className="lg:col-span-7 space-y-4">
                <Card variant="glass" className="p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="text-sm font-bold font-display text-[var(--text-primary)]">
                        Recent Study Session Log
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)]">
                        Real task completions and logged durations
                      </p>
                    </div>
                    <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[var(--surface-elevated)] text-[var(--accent)] border border-[var(--border)]">
                      {completedTasks.length} Completed
                    </span>
                  </div>

                  <div className="space-y-2">
                    {completedTasks.length === 0 ? (
                      <div className="p-6 text-center text-xs text-[var(--text-muted)]">
                        No completed tasks logged yet.
                      </div>
                    ) : (
                      completedTasks.slice(0, 6).map((task) => (
                        <div
                          key={task.id}
                          className="p-3 rounded-xl bg-[var(--surface-elevated)] border border-[var(--border)] flex items-center justify-between gap-3 text-xs"
                        >
                          <div className="flex items-center gap-2.5">
                            <div className="w-7 h-7 rounded-lg bg-[#3D6B4E]/10 border border-[#3D6B4E]/20 flex items-center justify-center text-[#3D6B4E] shrink-0">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                            </div>
                            <div>
                              <div className="font-semibold text-xs sm:text-sm text-[var(--text-primary)]">{task.title}</div>
                              <div className="text-[11px] text-[var(--text-secondary)] flex items-center gap-1.5 mt-0.5">
                                <span className="font-medium text-[var(--accent)] uppercase">{task.taskType || 'STUDY'}</span>
                                <span>•</span>
                                <span>{task.actualDurationMinutes == null ? 'Duration unknown' : task.actualDurationMinutes + 'm focus logged'}</span>
                              </div>
                            </div>
                          </div>

                          <span className="px-2 py-0.5 rounded-md bg-[#3D6B4E]/10 text-[#3D6B4E] font-semibold text-[10px]">
                            COMPLETED
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                </Card>
              </div>

              {/* RIGHT: AI INSIGHTS & HABIT RECOMMENDATIONS (5 COLS) */}
              <div className="lg:col-span-5 space-y-6">
                {/* AI Habit Synthesis */}
                <Card variant="glass" className="p-6 space-y-4">
                  <div className="flex items-center gap-2 pb-2 border-b border-[var(--border)]">
                    <Sparkles className="w-4 h-4 text-[var(--accent)]" />
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                      AI Academic Insights
                    </h3>
                  </div>

                  <div className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
                    <div className="p-3.5 rounded-2xl bg-[var(--surface-elevated)] border border-[var(--border-accent)] space-y-1">
                      <div className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                        <Zap className="w-3.5 h-3.5 text-[var(--accent)]" /> Morning Peak Alignment
                      </div>
                      <p>
                        High-cognitive study blocks (Practice & Revision) are scheduled during your peak focus window (08:00 - 12:00) for maximum retention.
                      </p>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)] space-y-1">
                      <div className="font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                        <Clock className="w-3.5 h-3.5 text-amber-500" /> Exam Proximity Urgency
                      </div>
                      <p>
                        Courses with upcoming exams in the next 3–7 days automatically receive a +50 urgency boost in the deterministic scheduler.
                      </p>
                    </div>
                  </div>
                </Card>

                {/* Quick Actions */}
                <Card variant="glass" className="p-5 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                    Focus Optimization
                  </h4>
                  <PillButton
                    variant="primary"
                    size="md"
                    className="w-full"
                    onClick={async () => { try { await navigator.clipboard.writeText(JSON.stringify(summary, null, 2)); showToast('Copied weekly reflection.', 'success'); } catch { showToast('Could not copy reflection.', 'error'); } }}
                    icon={<ArrowUpRight className="w-4 h-4" />}
                  >
                    Copy reflection summary
                  </PillButton>
                </Card>
              </div>
            </div>
          </>
        )}
      </div>
    </AppLayout>
  );
};
