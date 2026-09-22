import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { Card } from '../components/ui/Card';
import { GlassButton } from '../components/ui/GlassButton';
import { RiskAlertBanner } from '../components/ui/RiskAlertBanner';
import { TaskDetailModal } from './TaskDetailModal';
import { CreateTaskModal } from '../components/modals/CreateTaskModal';
import { CreateGoalModal } from '../components/modals/CreateGoalModal';
import { GoalDecompositionModal } from '../components/modals/GoalDecompositionModal';
import { useSchedule } from '../hooks/useSchedule';
import { useReplanFeed } from '../hooks/useReplanFeed';
import { useAuth } from '../hooks/useAuth';
import { Task, Goal, ScheduleBlock, ScheduleBlockStatus, ReplanTrigger } from '../types';
import {
  Clock,
  Plus,
  CalendarDays,
  CheckCircle2,
  XCircle,
  Timer,
  ArrowRight,
  Compass,
  RefreshCw,
  Check,
  Undo2,
  AlertTriangle,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../lib/utils';

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

/** Format an ISO datetime string to `HH:MM` in the user's local timezone. */
function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch {
    return '--:--';
  }
}

/** Human-readable duration from minutes. */
function formatDuration(minutes: number): string {
  if (minutes < 1) return '0 min';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/** Get a friendly greeting based on the hour. */
function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/** Format today's date for the header. */
function formatTodayDate(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

/** Checks whether an ISO date string falls on today (local time). */
function isToday(iso: string): boolean {
  try {
    const d = new Date(iso);
    const now = new Date();
    return (
      d.getFullYear() === now.getFullYear() &&
      d.getMonth() === now.getMonth() &&
      d.getDate() === now.getDate()
    );
  } catch {
    return false;
  }
}

const STATUS_CONFIG: Record<
  ScheduleBlockStatus,
  { label: string; bg: string; text: string; border: string; icon: React.ComponentType<{ className?: string }> }
> = {
  PLANNED: {
    label: 'Planned',
    bg: 'bg-blue-500/15',
    text: 'text-blue-400',
    border: 'border-blue-500/30',
    icon: Timer,
  },
  COMPLETED: {
    label: 'Done',
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-400',
    border: 'border-emerald-500/30',
    icon: CheckCircle2,
  },
  MISSED: {
    label: 'Missed',
    bg: 'bg-rose-500/15',
    text: 'text-rose-400',
    border: 'border-rose-500/30',
    icon: XCircle,
  },
  CANCELLED: {
    label: 'Cancelled',
    bg: 'bg-zinc-500/15',
    text: 'text-zinc-400',
    border: 'border-zinc-500/30',
    icon: XCircle,
  },
};

const TRIGGER_LABELS: Record<ReplanTrigger, string> = {
  MISSED_TASK: 'Missed Task',
  NEW_EVENT: 'New Event',
  SCHEDULE_DRIFT: 'Schedule Drift',
  MANUAL: 'Manual Replan',
  GOAL_CHANGE: 'Goal Change',
};

/* ------------------------------------------------------------------ */
/*  Component                                                         */
/* ------------------------------------------------------------------ */

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { todaySchedule, isLoadingToday, isErrorToday } = useSchedule();
  const { feed: replanFeed, acceptReplan, undoReplan, isPendingAction } = useReplanFeed();

  // Modals
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [selectedGoalForAI, setSelectedGoalForAI] = useState<Goal | null>(null);

  /* ---------- Derived data ---------- */

  const blocks = todaySchedule.blocks
    .slice()
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  // Remaining available time: total day availability minus what's planned
  const remainingMinutes = Math.max(
    0,
    (todaySchedule.focusMinutes + todaySchedule.fixedMinutes) > 0
      ? (todaySchedule.focusMinutes + todaySchedule.fixedMinutes) - todaySchedule.totalPlannedMinutes
      : 0
  );

  const completedBlocks = blocks.filter((b) => b.status === 'COMPLETED').length;
  const totalBlocks = blocks.length;
  const completionPct = totalBlocks > 0 ? Math.round((completedBlocks / totalBlocks) * 100) : 0;

  // Most recent replan that occurred today
  const recentReplan = replanFeed.find((ev) => isToday(ev.createdAt)) ?? null;

  // Find the "current" or next upcoming block
  const now = new Date();
  const currentOrNextBlock = blocks.find((b) => {
    const end = new Date(b.endTime);
    return end > now && b.status !== 'COMPLETED' && b.status !== 'CANCELLED';
  });

  /* ---------- Handlers ---------- */

  const handleBlockClick = (block: ScheduleBlock) => {
    if (block.task) {
      setSelectedTask(block.task);
    } else if (block.taskId) {
      // Construct a minimal Task object for the modal
      setSelectedTask({
        id: block.taskId,
        userId: block.userId,
        title: block.title || 'Scheduled Task',
        status: 'PENDING',
        createdAt: block.createdAt || '',
        updatedAt: block.updatedAt || '',
      } as Task);
    }
  };

  const [replanActionId, setReplanActionId] = useState<string | null>(null);

  const handleAcceptReplan = async (id: string) => {
    setReplanActionId(id);
    try {
      await acceptReplan(id);
    } finally {
      setReplanActionId(null);
    }
  };

  const handleUndoReplan = async (id: string) => {
    setReplanActionId(id);
    try {
      await undoReplan(id);
    } finally {
      setReplanActionId(null);
    }
  };

  /* ---------- Render ---------- */

  return (
    <AppLayout>
      {/* ── 1. Header ── */}
      <header className="flex items-center justify-between py-4 mb-2 select-none">
        <div className="flex items-center gap-3.5">
          <div
            onClick={() => navigate('/profile')}
            className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#6C5CE7] to-[#8B7CF6] text-white font-bold flex items-center justify-center text-sm shadow-md shadow-[#6C5CE7]/30 ring-2 ring-white/20 cursor-pointer hover:scale-105 transition-transform"
          >
            {(user?.name?.charAt(0) || 'U').toUpperCase()}
          </div>
          <div>
            <span className="text-xs font-medium text-[#B8AFC9] block">
              {getGreeting()},
            </span>
            <span className="text-base font-bold text-white tracking-tight">
              {user?.name || 'User'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            onClick={() => navigate('/onboarding')}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/06 border border-white/10 text-xs text-[#B8AFC9] hover:text-white hover:bg-white/10 transition-all whitespace-nowrap shrink-0"
            title="Revisit Onboarding Survey"
          >
            <Compass className="w-3.5 h-3.5 text-[#8B7CF6] shrink-0" />
            <span>Tour</span>
          </button>

          <GlassButton
            variant="secondary"
            size="sm"
            onClick={() => setIsTaskModalOpen(true)}
            icon={<Plus className="w-3.5 h-3.5" />}
          >
            Add Task
          </GlassButton>
        </div>
      </header>

      {/* ── Date headline ── */}
      <section className="mb-6">
        <motion.div
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
        >
          <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white leading-[1.15]">
            Today
          </h1>
          <p className="text-sm text-[#B8AFC9] mt-1 flex items-center gap-1.5">
            <CalendarDays className="w-3.5 h-3.5 text-[#8B7CF6]" />
            {formatTodayDate()}
          </p>
        </motion.div>
      </section>

      {/* ── 2. Remaining Time & Progress Stats ── */}
      <section className="mb-6">
        <div className="grid grid-cols-3 gap-3">
          {/* Total planned */}
          <Card variant="glass" className="p-4 text-center">
            <p className="text-[11px] font-medium text-[#B8AFC9] uppercase tracking-wider mb-1">Planned</p>
            <p className="text-xl font-bold text-white">{formatDuration(todaySchedule.totalPlannedMinutes)}</p>
          </Card>
          {/* Progress */}
          <Card variant="glass" className="p-4 text-center">
            <p className="text-[11px] font-medium text-[#B8AFC9] uppercase tracking-wider mb-1">Progress</p>
            <p className="text-xl font-bold text-white">
              {completedBlocks}/{totalBlocks}
              <span className="text-xs font-medium text-[#B8AFC9] ml-1">({completionPct}%)</span>
            </p>
          </Card>
          {/* Remaining */}
          <Card variant="glass" className="p-4 text-center">
            <p className="text-[11px] font-medium text-[#B8AFC9] uppercase tracking-wider mb-1">Remaining</p>
            <p className="text-xl font-bold text-white">
              {remainingMinutes > 0 ? formatDuration(remainingMinutes) : '—'}
            </p>
          </Card>
        </div>
      </section>

      {/* ── 3. Risk Alert Banner (conditional) ── */}
      <RiskAlertBanner className="mb-6" horizonDays={3} />

      {/* ── 4. Today's Schedule Blocks ── */}
      <section className="mb-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#8B7CF6]" />
            <span>Schedule</span>
          </h2>
          <GlassButton
            variant="secondary"
            size="sm"
            onClick={() => navigate('/planner')}
            icon={<ArrowRight className="w-3.5 h-3.5" />}
          >
            Planner
          </GlassButton>
        </div>

        {isLoadingToday && (
          <div className="py-10 text-center text-sm text-[#B8AFC9]">
            <RefreshCw className="w-5 h-5 animate-spin mx-auto mb-2 text-[#8B7CF6]" />
            Loading today's schedule…
          </div>
        )}

        {isErrorToday && (
          <div className="py-10 text-center text-sm text-rose-400">
            Failed to load schedule. Please try again.
          </div>
        )}

        {!isLoadingToday && !isErrorToday && blocks.length === 0 && (
          <Card variant="glass" className="p-8 text-center">
            <CalendarDays className="w-8 h-8 text-[#8B7CF6] mx-auto mb-3 opacity-60" />
            <p className="text-sm font-semibold text-white/80">No blocks scheduled for today</p>
            <p className="text-xs text-[#B8AFC9] mt-1">
              Generate a schedule from the{' '}
              <button
                onClick={() => navigate('/planner')}
                className="text-[#8B7CF6] hover:underline font-medium"
              >
                Planner page
              </button>
              .
            </p>
          </Card>
        )}

        {!isLoadingToday && blocks.length > 0 && (
          <div className="space-y-2.5">
            <AnimatePresence>
              {blocks.map((block, index) => {
                const status = block.status || 'PLANNED';
                const config = STATUS_CONFIG[status] || STATUS_CONFIG.PLANNED;
                const StatusIcon = config.icon;
                const isCurrent = currentOrNextBlock?.id === block.id;
                const blockTitle = block.title || block.task?.title || 'Untitled Block';
                const durationMs = new Date(block.endTime).getTime() - new Date(block.startTime).getTime();
                const durationMin = Math.round(durationMs / 60000);

                return (
                  <motion.div
                    key={block.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ delay: index * 0.04, duration: 0.25 }}
                  >
                    <button
                      type="button"
                      onClick={() => handleBlockClick(block)}
                      disabled={!block.taskId && !block.task}
                      className={cn(
                        'w-full text-left rounded-xl border p-4 transition-all duration-200 group',
                        isCurrent
                          ? 'bg-[#6C5CE7]/10 border-[#8B7CF6]/40 shadow-[0_0_20px_rgba(108,92,231,0.12)]'
                          : 'bg-white/[0.03] border-white/8 hover:bg-white/[0.06] hover:border-white/15',
                        (block.taskId || block.task) && 'cursor-pointer'
                      )}
                    >
                      <div className="flex items-center gap-3.5">
                        {/* Time column */}
                        <div className="shrink-0 w-[72px] text-right">
                          <p className={cn(
                            'text-sm font-semibold tabular-nums',
                            isCurrent ? 'text-[#8B7CF6]' : 'text-white/90'
                          )}>
                            {formatTime(block.startTime)}
                          </p>
                          <p className="text-[10px] text-[#B8AFC9]">
                            {formatTime(block.endTime)}
                          </p>
                        </div>

                        {/* Vertical divider */}
                        <div className={cn(
                          'w-0.5 self-stretch rounded-full min-h-[36px]',
                          isCurrent ? 'bg-[#8B7CF6]' : status === 'COMPLETED' ? 'bg-emerald-500/40' : 'bg-white/10'
                        )} />

                        {/* Content */}
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-0.5">
                            {isCurrent && (
                              <span className="shrink-0 w-2 h-2 rounded-full bg-[#8B7CF6] animate-pulse" />
                            )}
                            <h3 className={cn(
                              'text-sm font-semibold truncate',
                              status === 'COMPLETED' ? 'text-white/50 line-through' : 'text-white'
                            )}>
                              {blockTitle}
                            </h3>
                          </div>
                          <div className="flex items-center gap-2 text-[11px] text-[#B8AFC9]">
                            <span>{formatDuration(durationMin)}</span>
                            <span className="text-white/20">·</span>
                            <span className="capitalize">{block.type.toLowerCase()}</span>
                          </div>
                        </div>

                        {/* Status badge */}
                        <div className="shrink-0 flex items-center gap-1.5">
                          <span
                            className={cn(
                              'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border',
                              config.bg,
                              config.text,
                              config.border
                            )}
                          >
                            <StatusIcon className="w-3 h-3" />
                            {config.label}
                          </span>
                        </div>
                      </div>
                    </button>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* ── 5. Most Recent Replan (conditional, today only) ── */}
      {recentReplan && (
        <section className="mb-6">
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <h2 className="text-sm font-bold text-white/80 tracking-tight flex items-center gap-2 mb-3">
              <AlertTriangle className="w-3.5 h-3.5 text-amber-400" />
              <span>Recent Replan</span>
            </h2>
            <Card variant="glass" className="p-4 border-amber-500/20">
              <div className="flex items-start justify-between gap-2 mb-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-white/90">
                    {TRIGGER_LABELS[recentReplan.triggeredBy] || recentReplan.triggeredBy}
                  </span>
                  <span
                    className={cn(
                      'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border',
                      recentReplan.userAction === 'ACCEPTED'
                        ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30'
                        : recentReplan.userAction === 'UNDONE'
                        ? 'bg-zinc-500/15 text-zinc-400 border-zinc-500/30'
                        : 'bg-amber-500/15 text-amber-400 border-amber-500/30'
                    )}
                  >
                    {recentReplan.userAction === 'ACCEPTED'
                      ? 'Accepted'
                      : recentReplan.userAction === 'UNDONE'
                      ? 'Undone'
                      : 'Pending'}
                  </span>
                </div>
                <span className="text-[11px] text-white/40 shrink-0">
                  {formatTime(recentReplan.createdAt)}
                </span>
              </div>

              <p className="text-xs leading-relaxed text-white/75">{recentReplan.reason}</p>

              {recentReplan.metadata?.explanation && (
                <p className="mt-1 text-[11px] text-white/50 italic">
                  {String(recentReplan.metadata.explanation)}
                </p>
              )}

              {recentReplan.userAction === 'PENDING' && (
                <div className="mt-3 flex items-center justify-end gap-2 pt-2 border-t border-white/5">
                  <button
                    type="button"
                    onClick={() => handleAcceptReplan(recentReplan.id)}
                    disabled={isPendingAction}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/40"
                  >
                    <Check className={cn('h-3 w-3', replanActionId === recentReplan.id && 'animate-spin')} />
                    <span>{replanActionId === recentReplan.id ? 'Updating…' : 'Accept'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleUndoReplan(recentReplan.id)}
                    disabled={isPendingAction}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors bg-zinc-500/20 text-zinc-300 hover:bg-zinc-500/30 border border-zinc-500/40"
                  >
                    <Undo2 className="h-3 w-3" />
                    <span>Undo</span>
                  </button>
                </div>
              )}
            </Card>
          </motion.div>
        </section>
      )}

      {/* ── Modals ── */}
      {selectedTask && (
        <TaskDetailModal
          task={selectedTask}
          isOpen={!!selectedTask}
          onClose={() => setSelectedTask(null)}
        />
      )}

      <CreateTaskModal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
      />

      <CreateGoalModal
        isOpen={isGoalModalOpen}
        onClose={() => setIsGoalModalOpen(false)}
        onOpenAIBreakdown={(title) => {
          setSelectedGoalForAI({
            id: 'temp',
            userId: 'user-1',
            title,
            targetDate: new Date().toISOString(),
            status: 'ACTIVE',
            createdAt: '',
            updatedAt: '',
          });
        }}
      />

      {selectedGoalForAI && (
        <GoalDecompositionModal
          isOpen={!!selectedGoalForAI}
          onClose={() => setSelectedGoalForAI(null)}
          initialPrompt={selectedGoalForAI.title}
        />
      )}
    </AppLayout>
  );
};
