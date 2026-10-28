import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { RiskAlertBanner } from '../components/ui/RiskAlertBanner';
import { TaskDetailModal } from './TaskDetailModal';
import { CreateTaskModal } from '../components/modals/CreateTaskModal';
import { CreateGoalModal } from '../components/modals/CreateGoalModal';
import { GoalDecompositionModal } from '../components/modals/GoalDecompositionModal';
import { useSchedule } from '../hooks/useSchedule';
import { useReplanFeed } from '../hooks/useReplanFeed';
import { useTasks } from '../hooks/useTasks';
import { useAuth } from '../hooks/useAuth';
import { Task, Goal, ScheduleBlock, ScheduleBlockStatus, ReplanTrigger } from '../types';
import {
  Plus,
  CalendarDays,
  CheckCircle2,
  XCircle,
  Timer,
  ArrowRight,
  RefreshCw,
  Check,
  Undo2,
  AlertTriangle,
  Sparkles,
  Lock,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '../lib/utils';

/* ------------------------------------------------------------------ */
/*  Helpers                                                           */
/* ------------------------------------------------------------------ */

function formatTime(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit', hour12: false });
  } catch {
    return '--:--';
  }
}

function formatDuration(minutes: number): string {
  if (minutes < 1) return '0 min';
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

function getGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function formatTodayDate(): string {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
  });
}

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
    bg: 'bg-[#F2EDE4]',
    text: 'text-[#75685D]',
    border: 'border-[#D4CDBD]',
    icon: Timer,
  },
  COMPLETED: {
    label: 'Done',
    bg: 'bg-[#EFF2ED]',
    text: 'text-[#87947A]',
    border: 'border-[#C8D1C2]',
    icon: CheckCircle2,
  },
  MISSED: {
    label: 'Missed',
    bg: 'bg-[#F8EFEF]',
    text: 'text-[#A8424B]',
    border: 'border-[#E8D1D1]',
    icon: XCircle,
  },
  CANCELLED: {
    label: 'Cancelled',
    bg: 'bg-[#EFECE6]',
    text: 'text-[#75685D]',
    border: 'border-[#D4CDBD]',
    icon: XCircle,
  },
};

const TRIGGER_LABELS: Record<ReplanTrigger, string> = {
  MISSED_TASK: 'Missed Task Disruption',
  NEW_EVENT: 'Calendar Shift',
  SCHEDULE_DRIFT: 'Schedule Drift Detected',
  MANUAL: 'Adaptive Replan',
  GOAL_CHANGE: 'Goal Target Update',
};

/* ------------------------------------------------------------------ */
/*  Main Today Screen                                                 */
/* ------------------------------------------------------------------ */

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { todaySchedule, isLoadingToday, isErrorToday } = useSchedule();
  const { completeTask } = useTasks();
  const { feed: replanFeed, acceptReplan, undoReplan, isPendingAction } = useReplanFeed();

  // Modals
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [selectedGoalForAI, setSelectedGoalForAI] = useState<Goal | null>(null);

  /* ---------- Derived Data ---------- */

  const blocks = todaySchedule.blocks
    .slice()
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const remainingMinutes = Math.max(
    0,
    (todaySchedule.focusMinutes + todaySchedule.fixedMinutes) > 0
      ? (todaySchedule.focusMinutes + todaySchedule.fixedMinutes) - todaySchedule.totalPlannedMinutes
      : 0
  );

  const completedBlocks = blocks.filter((b) => b.status === 'COMPLETED').length;
  const totalBlocks = blocks.length;
  const completionPct = totalBlocks > 0 ? Math.round((completedBlocks / totalBlocks) * 100) : 0;

  const recentReplan = replanFeed.find((ev) => isToday(ev.createdAt)) ?? null;

  // Active or next upcoming focus block
  const now = new Date();
  const activeBlock = blocks.find((b) => {
    const start = new Date(b.startTime);
    const end = new Date(b.endTime);
    return start <= now && end >= now && b.status !== 'COMPLETED' && b.status !== 'CANCELLED';
  });

  const nextBlock = blocks.find((b) => {
    const start = new Date(b.startTime);
    return start > now && b.status !== 'COMPLETED' && b.status !== 'CANCELLED';
  });

  const currentOrNextBlock = activeBlock || nextBlock || null;

  /* ---------- Handlers ---------- */

  const handleBlockClick = (block: ScheduleBlock) => {
    if (block.task) {
      setSelectedTask(block.task);
    } else if (block.taskId) {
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

  const handleQuickComplete = async (e: React.MouseEvent, block: ScheduleBlock) => {
    e.stopPropagation();
    const taskId = block.taskId || block.task?.id;
    if (taskId) {
      try {
        await completeTask({ taskId });
      } catch {
        // Handled in hook
      }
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

  return (
    <AppLayout>
      {/* ── 1. Top Bar & Calm Greeting ── */}
      <header className="flex items-center justify-between py-3 mb-5 select-none border-b border-[#D4CDBD] pb-4">
        <div>
          <span className="text-xs font-medium text-[#75685D] block">
            {getGreeting()}, {user?.name?.split(' ')[0] || 'there'}
          </span>
          <div className="flex items-center gap-2 mt-0.5">
            <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-[#321813]">
              Today
            </h1>
            <span className="text-sm text-[#C9B5A0] font-normal">·</span>
            <span className="text-xs sm:text-sm text-[#75685D] font-normal flex items-center gap-1.5">
              <CalendarDays className="w-3.5 h-3.5 text-[#75685D]" />
              {formatTodayDate()}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsTaskModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#82434A] text-[#F7F4EB] font-medium text-xs shadow-xs hover:bg-[#70383F] active:scale-95 transition-all cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.5]" />
            <span>Add Focus Block</span>
          </button>
        </div>
      </header>

      {/* ── 2. What Matters Right Now: Active Command Tile ── */}
      <section className="mb-6">
        {currentOrNextBlock ? (
          <div className="rounded-xl border border-[#D4CDBD] bg-[#F7F4EB] p-5 shadow-xs relative overflow-hidden">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex items-center gap-2 flex-wrap">
                  {activeBlock ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#82434A] text-[#F7F4EB]">
                      <span className="w-1.5 h-1.5 rounded-full bg-[#F7F4EB] animate-pulse" />
                      Active Now
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold bg-[#F3ECE9] text-[#82434A] border border-[#D4CDBD]">
                      <Timer className="w-3 h-3 text-[#82434A]" />
                      Next Up at {formatTime(currentOrNextBlock.startTime)}
                    </span>
                  )}

                  {currentOrNextBlock.source === 'AI' && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#82434A] bg-[#F3ECE9] border border-[#D4CDBD] px-2 py-0.5 rounded-md">
                      <Sparkles className="w-3 h-3 text-[#82434A]" />
                      Nivi Optimized
                    </span>
                  )}

                  {currentOrNextBlock.isLocked && (
                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#75685D] bg-[#EFECE6] border border-[#D4CDBD] px-2 py-0.5 rounded-md">
                      <Lock className="w-3 h-3 text-[#75685D]" />
                      Locked Constraint
                    </span>
                  )}
                </div>

                <div>
                  <h2 className="text-base sm:text-lg font-bold font-display text-[#321813] tracking-tight">
                    {currentOrNextBlock.title || currentOrNextBlock.task?.title || 'Scheduled Focus Block'}
                  </h2>
                  <p className="text-xs text-[#75685D] mt-0.5">
                    {formatTime(currentOrNextBlock.startTime)} – {formatTime(currentOrNextBlock.endTime)}
                    {' · '}
                    {formatDuration(
                      Math.round(
                        (new Date(currentOrNextBlock.endTime).getTime() - new Date(currentOrNextBlock.startTime).getTime()) / 60000
                      )
                    )}
                    {currentOrNextBlock.reason ? ` · ${currentOrNextBlock.reason}` : ''}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={(e) => handleQuickComplete(e, currentOrNextBlock)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#EFF2ED] border border-[#C8D1C2] text-[#87947A] hover:bg-[#E3E8DF] font-medium text-xs transition-colors cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Mark Done</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleBlockClick(currentOrNextBlock)}
                  className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#F7F4EB] border border-[#D4CDBD] text-[#321813] hover:bg-[#EAE5D7] font-medium text-xs transition-colors cursor-pointer"
                >
                  <span>Details</span>
                  <ChevronRight className="w-3.5 h-3.5 text-[#75685D]" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-[#D4CDBD] bg-[#F7F4EB] p-5 shadow-xs flex items-center justify-between gap-4">
            <div className="space-y-1">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-[#87947A] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#87947A]" />
                Schedule In Control
              </span>
              <p className="text-sm font-semibold font-display text-[#321813]">
                No active focus block right now.
              </p>
              <p className="text-xs text-[#75685D]">
                {totalBlocks > 0
                  ? `You have completed ${completedBlocks} of ${totalBlocks} planned blocks for today.`
                  : 'Add a task or generate your adaptive plan in the planner workspace.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => navigate('/legacy/planner')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F3ECE9] border border-[#D4CDBD] text-[#82434A] hover:bg-[#E9DFDB] font-medium text-xs transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <span>View Planner</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}
      </section>

      {/* ── 3. Rhythm & Plan Metrics ── */}
      <section className="mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {/* Total Planned */}
          <div className="rounded-xl border border-[#D4CDBD] bg-[#F7F4EB] p-4">
            <p className="text-[11px] font-medium text-[#75685D] uppercase tracking-wider mb-1">
              Planned Focus
            </p>
            <p className="text-xl font-bold font-display text-[#321813]">
              {formatDuration(todaySchedule.totalPlannedMinutes)}
            </p>
            <p className="text-[11px] text-[#75685D] mt-0.5">
              Across {totalBlocks} scheduled {totalBlocks === 1 ? 'block' : 'blocks'}
            </p>
          </div>

          {/* Progress */}
          <div className="rounded-xl border border-[#D4CDBD] bg-[#F7F4EB] p-4">
            <div className="flex items-center justify-between mb-1">
              <p className="text-[11px] font-medium text-[#75685D] uppercase tracking-wider">
                Progress
              </p>
              <span className="text-xs font-semibold text-[#321813]">
                {completionPct}%
              </span>
            </div>
            <p className="text-xl font-bold font-display text-[#321813]">
              {completedBlocks} <span className="text-sm font-normal text-[#75685D]">/ {totalBlocks} completed</span>
            </p>
            <div className="w-full bg-[#E5DFCFC2] rounded-full h-1.5 mt-2 overflow-hidden">
              <div
                className="bg-[#82434A] h-full rounded-full transition-all duration-300"
                style={{ width: `${completionPct}%` }}
              />
            </div>
          </div>

          {/* Available Buffer */}
          <div className="rounded-xl border border-[#D4CDBD] bg-[#F7F4EB] p-4">
            <p className="text-[11px] font-medium text-[#75685D] uppercase tracking-wider mb-1">
              Available Buffer
            </p>
            <p className="text-xl font-bold font-display text-[#321813]">
              {remainingMinutes > 0 ? formatDuration(remainingMinutes) : '0m'}
            </p>
            <p className="text-[11px] text-[#75685D] mt-0.5">
              Unallocated breathing room
            </p>
          </div>
        </div>
      </section>

      {/* ── 4. Risk Alert Banner (conditional) ── */}
      <RiskAlertBanner className="mb-6" horizonDays={3} />

      {/* ── 5. Adaptive Replan Callout (conditional, today only) ── */}
      {recentReplan && (
        <section className="mb-6">
          <div className="rounded-xl border border-[#D4CDBD] bg-[#F7F4EB] p-4 text-[#321813]">
            <div className="flex items-start justify-between gap-3 mb-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="p-1 rounded-md bg-[#F3ECE9] text-[#82434A]">
                  <AlertTriangle className="w-3.5 h-3.5" />
                </span>
                <span className="text-xs font-bold font-display text-[#321813]">
                  {TRIGGER_LABELS[recentReplan.triggeredBy] || recentReplan.triggeredBy}
                </span>
                <span
                  className={cn(
                    'inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider border',
                    recentReplan.userAction === 'ACCEPTED'
                      ? 'bg-[#EFF2ED] text-[#87947A] border-[#C8D1C2]'
                      : recentReplan.userAction === 'UNDONE'
                      ? 'bg-[#EFECE6] text-[#75685D] border-[#D4CDBD]'
                      : 'bg-[#F3ECE9] text-[#82434A] border-[#D4CDBD]'
                  )}
                >
                  {recentReplan.userAction === 'ACCEPTED'
                    ? 'Accepted'
                    : recentReplan.userAction === 'UNDONE'
                    ? 'Undone'
                    : 'Pending Confirmation'}
                </span>
              </div>
              <span className="text-[11px] text-[#75685D] shrink-0">
                {formatTime(recentReplan.createdAt)}
              </span>
            </div>

            <p className="text-xs text-[#75685D] leading-relaxed">
              {recentReplan.reason}
            </p>

            {recentReplan.metadata?.explanation && (
              <p className="mt-1 text-[11px] text-[#75685D] italic">
                {String(recentReplan.metadata.explanation)}
              </p>
            )}

            {recentReplan.userAction === 'PENDING' && (
              <div className="mt-3 flex items-center justify-end gap-2 pt-2 border-t border-[#D4CDBD]">
                <button
                  type="button"
                  onClick={() => handleAcceptReplan(recentReplan.id)}
                  disabled={isPendingAction}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors bg-[#EFF2ED] text-[#87947A] hover:bg-[#E3E8DF] border border-[#C8D1C2] cursor-pointer"
                >
                  <Check className={cn('h-3 w-3', replanActionId === recentReplan.id && 'animate-spin')} />
                  <span>{replanActionId === recentReplan.id ? 'Updating…' : 'Accept Adapted Plan'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleUndoReplan(recentReplan.id)}
                  disabled={isPendingAction}
                  className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-colors bg-[#F7F4EB] text-[#75685D] hover:bg-[#EAE5D7] border border-[#D4CDBD] cursor-pointer"
                >
                  <Undo2 className="h-3 w-3" />
                  <span>Undo</span>
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {/* ── 6. Today's Adaptive Schedule Timeline ── */}
      <section className="mb-8">
        <div className="flex items-center justify-between mb-3.5">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-bold font-display text-[#321813] tracking-tight">
              Today's Schedule
            </h2>
            <span className="text-xs text-[#75685D]">
              ({blocks.length} {blocks.length === 1 ? 'block' : 'blocks'})
            </span>
          </div>

          <button
            type="button"
            onClick={() => navigate('/legacy/planner')}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#82434A] hover:text-[#70383F] transition-colors cursor-pointer"
          >
            <span>Open Planner</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {isLoadingToday && (
          <div className="py-12 text-center text-xs text-[#75685D] bg-[#F7F4EB] rounded-xl border border-[#D4CDBD]">
            <RefreshCw className="w-4 h-4 animate-spin mx-auto mb-2 text-[#82434A]" />
            Loading today's schedule…
          </div>
        )}

        {isErrorToday && (
          <div className="py-8 text-center text-xs text-[#A8424B] bg-[#F8EFEF] rounded-xl border border-[#E8D1D1]">
            Failed to load schedule. Please try refreshing.
          </div>
        )}

        {!isLoadingToday && !isErrorToday && blocks.length === 0 && (
          <div className="p-8 text-center bg-[#F7F4EB] rounded-xl border border-[#D4CDBD] shadow-xs">
            <div className="w-10 h-10 rounded-xl bg-[#F3ECE9] text-[#82434A] flex items-center justify-center mx-auto mb-3">
              <Calendar className="w-5 h-5" />
            </div>
            <h3 className="text-sm font-semibold font-display text-[#321813]">No blocks scheduled for today</h3>
            <p className="text-xs text-[#75685D] mt-1 max-w-sm mx-auto">
              ZeitPlan builds adaptive plans around your constraints. Run AI Auto-Plan or add your commitments to start.
            </p>
            <div className="flex items-center justify-center gap-2 mt-4">
              <button
                type="button"
                onClick={() => navigate('/legacy/planner')}
                className="px-3.5 py-1.5 rounded-xl bg-[#82434A] text-[#F7F4EB] text-xs font-medium hover:bg-[#70383F] transition-colors cursor-pointer"
              >
                Go to Planner
              </button>
              <button
                type="button"
                onClick={() => setIsTaskModalOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-[#F7F4EB] border border-[#D4CDBD] text-[#321813] text-xs font-medium hover:bg-[#EAE5D7] transition-colors cursor-pointer"
              >
                Add Task
              </button>
            </div>
          </div>
        )}

        {!isLoadingToday && blocks.length > 0 && (
          <div className="space-y-2">
            <AnimatePresence>
              {blocks.map((block, index) => {
                const status = block.status || 'PLANNED';
                const config = STATUS_CONFIG[status] || STATUS_CONFIG.PLANNED;
                const StatusIcon = config.icon;
                const isCurrent = currentOrNextBlock?.id === block.id;
                const blockTitle = block.title || block.task?.title || 'Focus Block';
                const durationMs = new Date(block.endTime).getTime() - new Date(block.startTime).getTime();
                const durationMin = Math.round(durationMs / 60000);
                const isLocked = block.isLocked || block.type === 'FIXED';
                const isAI = block.source === 'AI';

                return (
                  <motion.div
                    key={block.id}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -6 }}
                    transition={{ delay: index * 0.03, duration: 0.2 }}
                  >
                    <div
                      onClick={() => handleBlockClick(block)}
                      className={cn(
                        'w-full rounded-xl border p-3.5 transition-all duration-150 flex items-center justify-between gap-3 text-left cursor-pointer group',
                        isCurrent
                          ? 'bg-[#F4EFE7] border-[#82434A] shadow-xs ring-1 ring-[#82434A]/25'
                          : 'bg-[#F7F4EB] border-[#D4CDBD] hover:border-[#C9B5A0] hover:bg-[#F4EFE7]'
                      )}
                    >
                      {/* Left: Time marker */}
                      <div className="shrink-0 w-20 text-right">
                        <span className={cn(
                          'text-xs font-semibold tabular-nums block',
                          isCurrent ? 'text-[#82434A]' : 'text-[#321813]'
                        )}>
                          {formatTime(block.startTime)}
                        </span>
                        <span className="text-[10px] text-[#75685D] tabular-nums block">
                          {formatTime(block.endTime)}
                        </span>
                      </div>

                      {/* Timeline divider node */}
                      <div className="flex flex-col items-center self-stretch justify-center shrink-0">
                        <div className={cn(
                          'w-2 h-2 rounded-full',
                          status === 'COMPLETED'
                            ? 'bg-[#87947A]'
                            : isCurrent
                            ? 'bg-[#82434A]'
                            : 'bg-[#D4CDBD]'
                        )} />
                      </div>

                      {/* Center: Block details */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-0.5 flex-wrap">
                          <h3 className={cn(
                            'text-xs sm:text-sm font-semibold truncate',
                            status === 'COMPLETED' ? 'text-[#75685D] line-through' : 'text-[#321813]'
                          )}>
                            {blockTitle}
                          </h3>

                          {isLocked && (
                            <span className="text-[10px] font-medium text-[#75685D] bg-[#EFECE6] border border-[#D4CDBD] px-1.5 py-0.2 rounded">
                              Locked
                            </span>
                          )}

                          {isAI && (
                            <span className="text-[10px] font-medium text-[#82434A] bg-[#F3ECE9] border border-[#D4CDBD] px-1.5 py-0.2 rounded flex items-center gap-1">
                              <Sparkles className="w-2.5 h-2.5 text-[#82434A]" /> AI
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-[#75685D] flex-wrap">
                          <span>{formatDuration(durationMin)}</span>
                          {block.reason && (
                            <>
                              <span className="text-[#C9B5A0]">·</span>
                              <span className="truncate max-w-xs">{block.reason}</span>
                            </>
                          )}
                        </div>
                      </div>

                      {/* Right: Status badge & Complete trigger */}
                      <div className="shrink-0 flex items-center gap-2">
                        <span
                          className={cn(
                            'inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border',
                            config.bg,
                            config.text,
                            config.border
                          )}
                        >
                          <StatusIcon className="w-3 h-3" />
                          <span>{config.label}</span>
                        </span>

                        {status !== 'COMPLETED' && (
                          <button
                            type="button"
                            onClick={(e) => handleQuickComplete(e, block)}
                            className="w-7 h-7 rounded-lg border border-[#D4CDBD] bg-[#F7F4EB] text-[#75685D] hover:text-[#87947A] hover:border-[#87947A] hover:bg-[#EFF2ED] flex items-center justify-center transition-colors cursor-pointer"
                            title="Mark completed"
                          >
                            <Check className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}
      </section>

      {/* ── 7. Modals ── */}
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
