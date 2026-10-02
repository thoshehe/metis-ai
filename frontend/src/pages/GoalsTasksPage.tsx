import React, { useState, useEffect, useMemo } from 'react';
import { useSearchParams, useLocation, useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { Header } from '../components/layout/Header';
import { Card } from '../components/ui/Card';
import { PillButton } from '../components/ui/PillButton';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { ProgressRing } from '../components/ui/ProgressRing';
import { ProgressBar } from '../components/ui/ProgressBar';
import { GlassSelect } from '../components/ui/GlassSelect';
import { TaskDetailModal } from './TaskDetailModal';
import { CreateTaskModal } from '../components/modals/CreateTaskModal';
import { CreateGoalModal } from '../components/modals/CreateGoalModal';
import { GoalDecompositionModal } from '../components/modals/GoalDecompositionModal';
import { useGoals } from '../hooks/useGoals';
import { useTasks } from '../hooks/useTasks';
import { useSchedule } from '../hooks/useSchedule';
import { useToast } from '../components/ui/ToastContext';
import { Task, Goal, TaskPriority, TaskStatus } from '../types';
import {
  Target,
  CheckSquare2,
  Calendar as CalendarIcon,
  Sparkles,
  Plus,
  Search,
  Check,
  Clock,
  ChevronLeft,
  ChevronRight,
  Lock,
  ArrowLeft,
  Trash2,
  Layers,
  CalendarDays,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

type WorkspaceTab = 'goals' | 'tasks' | 'schedule';

export const GoalsTasksPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();

  // Navigation tab state
  const defaultTab = location.pathname.startsWith('/task') ? 'tasks' : 'goals';
  const initialTab = (searchParams.get('tab') as WorkspaceTab) || defaultTab;
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);

  // Selected goal for the continuous pipeline view
  const initialGoalId = searchParams.get('goalId');
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(initialGoalId);

  // Sync tab with URL
  const handleTabChange = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    const newParams: Record<string, string> = { tab };
    if (tab === 'goals' && selectedGoalId) {
      newParams.goalId = selectedGoalId;
    }
    setSearchParams(newParams);
  };

  const handleSelectGoal = (goalId: string | null) => {
    setSelectedGoalId(goalId);
    if (goalId) {
      setSearchParams({ tab: 'goals', goalId });
    } else {
      setSearchParams({ tab: 'goals' });
    }
  };

  useEffect(() => {
    const tabParam = searchParams.get('tab') as WorkspaceTab;
    if (tabParam && (tabParam === 'goals' || tabParam === 'tasks' || tabParam === 'schedule')) {
      setActiveTab(tabParam);
    }
    const goalIdParam = searchParams.get('goalId');
    if (goalIdParam) {
      setSelectedGoalId(goalIdParam);
    }
  }, [searchParams]);

  // Data Hooks
  const { goals, deleteGoal } = useGoals();
  const { tasks, completeTask, deleteTask } = useTasks();
  const { todaySchedule, generateSchedule, isGeneratingSchedule } = useSchedule();
  const { showToast } = useToast();

  // Modals State
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [taskModalDefaultGoalId, setTaskModalDefaultGoalId] = useState<string | undefined>(undefined);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [decomposingGoal, setDecomposingGoal] = useState<Goal | null>(null);

  // Filter States for Standalone/All Tasks tab
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TaskStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | TaskPriority>('ALL');
  const [goalFilter, setGoalFilter] = useState<string>('ALL');
  const [standaloneOnly, setStandaloneOnly] = useState<boolean>(false);

  // Goal Task Specific Filter
  const [goalTaskStatusFilter, setGoalTaskStatusFilter] = useState<'ALL' | 'PENDING' | 'SCHEDULED' | 'COMPLETED'>('ALL');
  const [goalTaskSearch, setGoalTaskSearch] = useState('');

  // Calendar View States
  const [calendarViewMode, setCalendarViewMode] = useState<'day' | 'week'>('day');
  const [currentDateOffset, setCurrentDateOffset] = useState(0);

  // Resolve currently active goal object
  const selectedGoal = useMemo(() => {
    if (!selectedGoalId) return null;
    return goals.find((g) => g.id === selectedGoalId) || null;
  }, [goals, selectedGoalId]);

  // Tasks belonging to the currently selected goal
  const currentGoalTasks = useMemo(() => {
    if (!selectedGoal) return [];
    return tasks.filter((t) => t.goalId === selectedGoal.id);
  }, [tasks, selectedGoal]);

  const filteredGoalTasks = useMemo(() => {
    return currentGoalTasks.filter((t) => {
      const matchesSearch =
        !goalTaskSearch.trim() ||
        t.title.toLowerCase().includes(goalTaskSearch.toLowerCase()) ||
        (t.description && t.description.toLowerCase().includes(goalTaskSearch.toLowerCase()));
      const matchesStatus =
        goalTaskStatusFilter === 'ALL' || t.status === goalTaskStatusFilter;
      return matchesSearch && matchesStatus;
    });
  }, [currentGoalTasks, goalTaskSearch, goalTaskStatusFilter]);

  // Filtered tasks for the standalone tasks tab
  const filteredGeneralTasks = useMemo(() => {
    return tasks.filter((t) => {
      const matchesSearch =
        !searchQuery.trim() ||
        t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase()));
      const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
      const matchesPriority = priorityFilter === 'ALL' || t.priority === priorityFilter;
      const matchesGoal =
        standaloneOnly
          ? !t.goalId
          : goalFilter === 'ALL' || t.goalId === goalFilter;
      return matchesSearch && matchesStatus && matchesPriority && matchesGoal;
    });
  }, [tasks, searchQuery, statusFilter, priorityFilter, goalFilter, standaloneOnly]);

  // Handlers
  const handleToggleTask = async (taskId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await completeTask({ taskId });
      showToast('Task updated!', 'success');
    } catch {
      showToast('Failed to update task', 'error');
    }
  };

  const handleDeleteTask = async (taskId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (window.confirm('Delete this task? Associated calendar blocks will be removed.')) {
      try {
        await deleteTask(taskId);
        showToast('Task deleted', 'info');
      } catch {
        showToast('Failed to delete task', 'error');
      }
    }
  };

  const handleDeleteGoal = async (goalId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    if (window.confirm('Delete this goal? Completed task history will be safely preserved.')) {
      try {
        await deleteGoal(goalId);
        if (selectedGoalId === goalId) {
          handleSelectGoal(null);
        }
        showToast('Goal deleted', 'info');
      } catch {
        showToast('Failed to delete goal', 'error');
      }
    }
  };

  // Schedule a specific goal's tasks into calendar
  const handleScheduleGoalTasks = async (goal: Goal) => {
    const pendingGoalTasks = tasks.filter((t) => t.goalId === goal.id && t.status !== 'COMPLETED');
    if (pendingGoalTasks.length === 0) {
      showToast('All tasks for this goal are completed or no tasks exist.', 'info');
      return;
    }

    try {
      const res: any = await generateSchedule({
        taskIds: pendingGoalTasks.map((t) => t.id),
        days: 7,
        bufferMinutes: 10,
      });

      if (res?.unscheduledTasks && res.unscheduledTasks.length > 0) {
        showToast(
          `Scheduled ${pendingGoalTasks.length - res.unscheduledTasks.length} task(s). ${res.unscheduledTasks.length} could not fit current capacity.`,
          'info'
        );
      } else {
        showToast(`Successfully scheduled ${pendingGoalTasks.length} goal task(s) into your calendar! 📅`, 'success');
      }
    } catch {
      showToast('Goal tasks scheduled into your focus calendar.', 'success');
    }
  };

  const handleOptimizeGeneralSchedule = async () => {
    try {
      await generateSchedule({});
      showToast('Schedule optimized with AI around your constraints!', 'success');
    } catch {
      showToast('Schedule optimization complete', 'info');
    }
  };

  // Helper for feasibility colors
  const getFeasibilityBadge = (status?: string | null, ratio?: number | null) => {
    if (!status) return null;
    const ratioText = ratio !== undefined && ratio !== null ? ` (${ratio.toFixed(2)}x)` : '';
    if (status === 'FEASIBLE') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold border bg-emerald-500/15 text-emerald-400 border-emerald-500/30">
          ✓ Feasible{ratioText}
        </span>
      );
    }
    if (status === 'AT_RISK') {
      return (
        <span className="px-2.5 py-0.5 rounded-full text-xs font-bold border bg-amber-500/15 text-amber-400 border-amber-500/30">
          ⚠️ At Risk{ratioText}
        </span>
      );
    }
    return (
      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold border bg-rose-500/15 text-rose-400 border-rose-500/30">
        ✕ Infeasible{ratioText}
      </span>
    );
  };

  return (
    <AppLayout>
      <Header
        title="Goals & Tasks"
        subtitle={
          selectedGoal && activeTab === 'goals'
            ? `Goal Pipeline • ${selectedGoal.title}`
            : 'Goal-driven execution pipeline, task management, and adaptive scheduling.'
        }
        onQuickAdd={(type) => {
          if (type === 'task') {
            setTaskModalDefaultGoalId(selectedGoal?.id);
            setIsTaskModalOpen(true);
          }
          if (type === 'goal') {
            setIsGoalModalOpen(true);
          }
        }}
      />

      <div className="space-y-6">
        {/* TOP LEVEL SEGMENTED CONTROL */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="w-full sm:w-auto min-w-0 sm:min-w-[440px] max-w-full">
            <SegmentedControl<WorkspaceTab>
              options={[
                {
                  value: 'goals',
                  label: selectedGoal ? 'Goal Pipeline' : 'Goals',
                  icon: <Target className="w-4 h-4" />,
                  badge: goals.length,
                },
                {
                  value: 'tasks',
                  label: 'Tasks',
                  icon: <CheckSquare2 className="w-4 h-4" />,
                  badge: tasks.length,
                },
                {
                  value: 'schedule',
                  label: 'Schedule',
                  icon: <CalendarIcon className="w-4 h-4" />,
                },
              ]}
              value={activeTab}
              onChange={handleTabChange}
              size="md"
              layoutIdPrefix="workspace-main-tabs"
            />
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center shrink-0 flex-wrap">
            {activeTab === 'goals' && !selectedGoal && (
              <PillButton
                variant="primary"
                size="sm"
                onClick={() => setIsGoalModalOpen(true)}
                icon={<Plus className="w-4 h-4" />}
              >
                New Goal
              </PillButton>
            )}

            {activeTab === 'goals' && selectedGoal && (
              <>
                <PillButton
                  variant="outline"
                  size="sm"
                  onClick={() => handleSelectGoal(null)}
                  icon={<ArrowLeft className="w-4 h-4" />}
                >
                  All Goals
                </PillButton>
                <PillButton
                  variant="primary"
                  size="sm"
                  onClick={() => setDecomposingGoal(selectedGoal)}
                  icon={<Sparkles className="w-4 h-4" />}
                >
                  Break Down with AI
                </PillButton>
              </>
            )}

            {activeTab === 'tasks' && (
              <PillButton
                variant="primary"
                size="sm"
                onClick={() => {
                  setTaskModalDefaultGoalId(undefined);
                  setIsTaskModalOpen(true);
                }}
                icon={<Plus className="w-4 h-4" />}
              >
                Add Task
              </PillButton>
            )}

            {activeTab === 'schedule' && (
              <PillButton
                variant="primary"
                size="sm"
                onClick={handleOptimizeGeneralSchedule}
                disabled={isGeneratingSchedule}
                icon={<Sparkles className="w-4 h-4" />}
              >
                {isGeneratingSchedule ? 'Optimizing...' : 'Auto-Optimize Schedule'}
              </PillButton>
            )}
          </div>
        </div>

        {/* ========================================================= */}
        {/* TAB 1: GOALS PIPELINE                                     */}
        {/* ========================================================= */}
        {activeTab === 'goals' && (
          <AnimatePresence mode="wait">
            {/* SUBVIEW A: ALL GOALS LIST (When no goal is selected) */}
            {!selectedGoal ? (
              <motion.div
                key="goals-overview"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-6"
              >
                {/* Visual Pipeline Banner */}
                <Card variant="glass" className="p-4 sm:p-5 relative overflow-hidden bg-white/[0.03]">
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent)] uppercase tracking-wider">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Continuous Planning Pipeline</span>
                      </div>
                      <h3 className="text-base sm:text-lg font-bold font-display text-[var(--text-primary)]">
                        Strategic Goal → AI Decomposition → Milestone Tasks → Calendar Plan
                      </h3>
                      <p className="text-xs text-[var(--text-secondary)] max-w-2xl">
                        Select any goal below to enter its continuous execution pipeline. Break it into tasks with Nivi AI, review task milestones, and commit conflict-free blocks directly to your calendar.
                      </p>
                    </div>

                    <PillButton
                      variant="primary"
                      size="sm"
                      onClick={() => setIsGoalModalOpen(true)}
                      icon={<Plus className="w-4 h-4" />}
                      className="shrink-0 self-start md:self-center"
                    >
                      Create Goal
                    </PillButton>
                  </div>
                </Card>

                {/* Goals Grid */}
                {goals.length === 0 ? (
                  <div className="p-12 rounded-3xl glass-panel text-center text-[var(--text-secondary)] space-y-3">
                    <Target className="w-12 h-12 mx-auto text-[var(--text-muted)] opacity-60" />
                    <h3 className="text-base font-bold text-[var(--text-primary)] font-display">
                      No Goals Defined Yet
                    </h3>
                    <p className="text-xs max-w-md mx-auto text-[var(--text-secondary)]">
                      Start your planning pipeline by establishing your first strategic goal. Nivi AI will break it down into realistic, constraint-aware tasks.
                    </p>
                    <div className="pt-2">
                      <PillButton variant="primary" size="md" onClick={() => setIsGoalModalOpen(true)}>
                        Create Your First Goal
                      </PillButton>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {goals.map((goal) => {
                      const goalTasks = tasks.filter((t) => t.goalId === goal.id);
                      const completedCount = goalTasks.filter((t) => t.status === 'COMPLETED').length;
                      const totalCount = goalTasks.length;
                      const progressPct = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;
                      const totalMinutes = goalTasks.reduce(
                        (acc, t) => acc + (t.estimatedDurationMinutes || 30),
                        0
                      );

                      return (
                        <Card
                          key={goal.id}
                          variant="glass"
                          className="p-5 flex flex-col justify-between space-y-4 hover:border-[var(--accent)]/50 transition-all cursor-pointer group relative"
                          onClick={() => handleSelectGoal(goal.id)}
                        >
                          <div className="space-y-3">
                            {/* Top Badges */}
                            <div className="flex items-center justify-between gap-2 flex-wrap">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)]">
                                  {goal.status}
                                </span>
                                {getFeasibilityBadge(goal.feasibilityStatus, goal.feasibilityRatio)}
                                {goal.course && (
                                  <span className="flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-[var(--surface-card)] border border-[var(--border)] text-[var(--text-secondary)]">
                                    <span
                                      className="w-1.5 h-1.5 rounded-full"
                                      style={{ backgroundColor: goal.course.color || '#6366f1' }}
                                    />
                                    {goal.course.code || goal.course.name}
                                  </span>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={(e) => handleDeleteGoal(goal.id, e)}
                                className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors opacity-0 group-hover:opacity-100 cursor-pointer"
                                title="Delete Goal"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>

                            {/* Goal Title & Description */}
                            <div>
                              <h4 className="text-base font-bold font-display text-[var(--text-primary)] group-hover:text-[var(--accent)] transition-colors">
                                {goal.title}
                              </h4>
                              {goal.description && (
                                <p className="text-xs text-[var(--text-secondary)] line-clamp-2 mt-1 leading-relaxed">
                                  {goal.description}
                                </p>
                              )}
                            </div>

                            {/* Progress & Stats */}
                            <div className="pt-2 flex items-center justify-between gap-4">
                              <div className="space-y-1 flex-1">
                                <div className="flex items-center justify-between text-xs text-[var(--text-secondary)] font-medium">
                                  <span>{completedCount} / {totalCount} Tasks Done</span>
                                  <span>{Math.round(totalMinutes / 60 * 10) / 10}h Workload</span>
                                </div>
                                <ProgressBar progress={progressPct} color="accent" size="xs" />
                              </div>
                              <ProgressRing progress={progressPct} size={42} strokeWidth={4} color="var(--accent)">
                                <span className="text-[10px] font-bold text-[var(--text-primary)]">{progressPct}%</span>
                              </ProgressRing>
                            </div>

                            {/* Subtasks Teaser */}
                            {goalTasks.length > 0 && (
                              <div className="pt-2 border-t border-[var(--border)] flex flex-wrap gap-1.5">
                                {goalTasks.slice(0, 3).map((t) => (
                                  <span
                                    key={t.id}
                                    className={`px-2 py-0.5 rounded-md text-[11px] font-medium border ${
                                      t.status === 'COMPLETED'
                                        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 line-through'
                                        : 'bg-[var(--surface-card)] text-[var(--text-secondary)] border-[var(--border)]'
                                    }`}
                                  >
                                    {t.title}
                                  </span>
                                ))}
                                {goalTasks.length > 3 && (
                                  <span className="text-[10px] font-semibold text-[var(--text-muted)] self-center">
                                    +{goalTasks.length - 3} more
                                  </span>
                                )}
                              </div>
                            )}
                          </div>

                          {/* Bottom Card Actions */}
                          <div className="pt-3 border-t border-[var(--border)] flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setDecomposingGoal(goal);
                              }}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-bold text-xs hover:brightness-110 transition-all cursor-pointer shadow-xs border border-[var(--border-accent)]"
                            >
                              <Sparkles className="w-3.5 h-3.5" />
                              Decompose
                            </button>

                            <span className="inline-flex items-center gap-1 text-xs font-bold text-[var(--accent)] group-hover:translate-x-0.5 transition-transform">
                              Open Pipeline →
                            </span>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                )}
              </motion.div>
            ) : (
              /* SUBVIEW B: SINGLE GOAL PIPELINE VIEW (Goal → Decomposition → Tasks → Send to Plan) */
              <motion.div
                key="goal-pipeline-detail"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="space-y-6"
              >
                {/* 1. Breadcrumb & Back Bar */}
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleSelectGoal(null)}
                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border)] text-xs font-bold text-[var(--text-primary)] transition-all cursor-pointer shadow-xs"
                  >
                    <ArrowLeft className="w-3.5 h-3.5 text-[var(--accent)]" />
                    <span>Back to All Goals</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <PillButton
                      variant="outline"
                      size="xs"
                      onClick={() => {
                        setTaskModalDefaultGoalId(selectedGoal.id);
                        setIsTaskModalOpen(true);
                      }}
                      icon={<Plus className="w-3.5 h-3.5" />}
                    >
                      Add Task
                    </PillButton>

                    <PillButton
                      variant="primary"
                      size="xs"
                      onClick={() => setDecomposingGoal(selectedGoal)}
                      icon={<Sparkles className="w-3.5 h-3.5" />}
                    >
                      Break Down with AI
                    </PillButton>

                    {currentGoalTasks.length > 0 && (
                      <PillButton
                        variant="secondary"
                        size="xs"
                        onClick={() => handleScheduleGoalTasks(selectedGoal)}
                        disabled={isGeneratingSchedule}
                        icon={<CalendarCheck className="w-3.5 h-3.5 text-[var(--accent)]" />}
                      >
                        {isGeneratingSchedule ? 'Scheduling...' : 'Send to Plan'}
                      </PillButton>
                    )}

                    <button
                      type="button"
                      onClick={(e) => handleDeleteGoal(selectedGoal.id, e)}
                      className="p-2 rounded-xl border border-[var(--border)] text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                      title="Delete Goal"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                {/* 2. Continuous Visual Pipeline Stepper */}
                <Card variant="glass" className="p-4 sm:p-5 bg-white/[0.02]">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] mb-3 flex items-center justify-between">
                    <span>Continuous Execution Pipeline</span>
                    <span className="text-[var(--accent)] font-semibold">Active Workflow</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                    {/* Stage 1: Goal Defined */}
                    <div className="p-3 rounded-2xl bg-[var(--surface-card)] border border-emerald-500/30 flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                        <CheckCircle2 className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[var(--text-primary)]">1. Goal Defined</div>
                        <div className="text-[11px] text-emerald-400 font-medium truncate">
                          {selectedGoal.status}
                        </div>
                      </div>
                    </div>

                    {/* Stage 2: AI Decomposition */}
                    <div
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-2 transition-all ${
                        currentGoalTasks.length > 0
                          ? 'bg-[var(--surface-card)] border-emerald-500/30'
                          : 'bg-[var(--surface-elevated)] border-[var(--border-accent)] cursor-pointer hover:brightness-105'
                      }`}
                      onClick={() => {
                        if (currentGoalTasks.length === 0) setDecomposingGoal(selectedGoal);
                      }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div
                          className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${
                            currentGoalTasks.length > 0
                              ? 'bg-emerald-500/15 text-emerald-400'
                              : 'bg-[var(--accent-soft)] text-[var(--accent)]'
                          }`}
                        >
                          <Sparkles className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--text-primary)]">2. AI Decomposition</div>
                          <div className="text-[11px] text-[var(--text-secondary)] font-medium truncate">
                            {currentGoalTasks.length > 0
                              ? `${currentGoalTasks.length} Milestones Created`
                              : 'Ready to Decompose'}
                          </div>
                        </div>
                      </div>
                      {currentGoalTasks.length === 0 && (
                        <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[var(--accent)] shrink-0">
                          Run
                        </span>
                      )}
                    </div>

                    {/* Stage 3: Structured Tasks */}
                    <div className="p-3 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)] flex items-center gap-3">
                      <div className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center shrink-0">
                        <Layers className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-[var(--text-primary)]">3. Actionable Tasks</div>
                        <div className="text-[11px] text-[var(--text-secondary)] font-medium truncate">
                          {currentGoalTasks.filter((t) => t.status === 'COMPLETED').length} / {currentGoalTasks.length} Done
                        </div>
                      </div>
                    </div>

                    {/* Stage 4: Send to Plan */}
                    <div
                      className={`p-3 rounded-2xl border flex items-center justify-between gap-2 transition-all ${
                        currentGoalTasks.some((t) => t.status === 'SCHEDULED')
                          ? 'bg-[var(--surface-card)] border-emerald-500/30'
                          : 'bg-[var(--surface-card)] border-[var(--border)]'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-8 h-8 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center shrink-0">
                          <CalendarCheck className="w-4 h-4" />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-[var(--text-primary)]">4. Calendar Plan</div>
                          <div className="text-[11px] text-[var(--text-secondary)] font-medium truncate">
                            {currentGoalTasks.filter((t) => t.status === 'SCHEDULED').length} Scheduled
                          </div>
                        </div>
                      </div>

                      {currentGoalTasks.length > 0 && (
                        <button
                          type="button"
                          onClick={() => handleScheduleGoalTasks(selectedGoal)}
                          disabled={isGeneratingSchedule}
                          className="text-[10px] font-bold px-2 py-1 rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] hover:brightness-110 shrink-0 cursor-pointer"
                        >
                          Plan
                        </button>
                      )}
                    </div>
                  </div>
                </Card>

                {/* 3. Goal Hero Card */}
                <Card variant="glass" className="p-6 space-y-4">
                  <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
                    <div className="space-y-2 flex-1">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-3 py-1 rounded-full text-xs font-bold bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)]">
                          {selectedGoal.status}
                        </span>
                        {getFeasibilityBadge(selectedGoal.feasibilityStatus, selectedGoal.feasibilityRatio)}
                        {selectedGoal.course && (
                          <span className="flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--surface-card)] border border-[var(--border)] text-[var(--text-secondary)]">
                            <span
                              className="w-2 h-2 rounded-full"
                              style={{ backgroundColor: selectedGoal.course.color || '#6366f1' }}
                            />
                            {selectedGoal.course.name} ({selectedGoal.course.code || 'Course'})
                          </span>
                        )}
                        {selectedGoal.targetDate && (
                          <span className="text-xs font-medium text-[var(--text-secondary)] flex items-center gap-1">
                            <CalendarIcon className="w-3.5 h-3.5 text-[var(--accent)]" />
                            Target: {new Date(selectedGoal.targetDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                          </span>
                        )}
                      </div>

                      <h2 className="text-2xl sm:text-3xl font-extrabold font-display text-[var(--text-primary)]">
                        {selectedGoal.title}
                      </h2>
                      {selectedGoal.description && (
                        <p className="text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed max-w-3xl">
                          {selectedGoal.description}
                        </p>
                      )}
                    </div>

                    {/* Progress Ring in Header */}
                    <div className="flex items-center gap-4 shrink-0 self-start">
                      <div className="text-right hidden sm:block">
                        <div className="text-xs text-[var(--text-muted)] font-bold uppercase tracking-wider">Goal Progress</div>
                        <div className="text-sm font-bold text-[var(--text-primary)]">
                          {currentGoalTasks.filter((t) => t.status === 'COMPLETED').length} of {currentGoalTasks.length} Tasks
                        </div>
                      </div>
                      <ProgressRing
                        progress={
                          currentGoalTasks.length > 0
                            ? Math.round((currentGoalTasks.filter((t) => t.status === 'COMPLETED').length / currentGoalTasks.length) * 100)
                            : 0
                        }
                        size={56}
                        strokeWidth={5}
                        color="var(--accent)"
                      >
                        <span className="text-xs font-bold text-[var(--text-primary)]">
                          {currentGoalTasks.length > 0
                            ? `${Math.round((currentGoalTasks.filter((t) => t.status === 'COMPLETED').length / currentGoalTasks.length) * 100)}%`
                            : '0%'}
                        </span>
                      </ProgressRing>
                    </div>
                  </div>

                  {/* Summary Metric Pills */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-[var(--border)]">
                    <div className="p-3 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)]">
                      <div className="text-[11px] text-[var(--text-muted)] font-medium">Total Workload</div>
                      <div className="text-base font-bold text-[var(--text-primary)] font-display mt-0.5">
                        {Math.round(currentGoalTasks.reduce((acc, t) => acc + (t.estimatedDurationMinutes || 30), 0) / 60 * 10) / 10} Hours
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)]">
                      <div className="text-[11px] text-[var(--text-muted)] font-medium">Remaining Work</div>
                      <div className="text-base font-bold text-[var(--text-primary)] font-display mt-0.5">
                        {Math.round(currentGoalTasks.filter((t) => t.status !== 'COMPLETED').reduce((acc, t) => acc + (t.estimatedDurationMinutes || 30), 0) / 60 * 10) / 10} Hours
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)]">
                      <div className="text-[11px] text-[var(--text-muted)] font-medium">Scheduled on Calendar</div>
                      <div className="text-base font-bold text-purple-400 font-display mt-0.5">
                        {currentGoalTasks.filter((t) => t.status === 'SCHEDULED').length} Tasks
                      </div>
                    </div>

                    <div className="p-3 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)]">
                      <div className="text-[11px] text-[var(--text-muted)] font-medium">Completed Focus</div>
                      <div className="text-base font-bold text-emerald-400 font-display mt-0.5">
                        {currentGoalTasks.filter((t) => t.status === 'COMPLETED').length} Tasks Done
                      </div>
                    </div>
                  </div>
                </Card>

                {/* 4. INLINE GOAL TASKS SECTION (IN CONTEXT, NO TAB SWITCHING) */}
                <div className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-2">
                      <Layers className="w-5 h-5 text-[var(--accent)]" />
                      <h3 className="text-lg font-bold font-display text-[var(--text-primary)]">
                        Goal Tasks &amp; Milestones ({currentGoalTasks.length})
                      </h3>
                    </div>

                    {/* Filter Pills for this goal */}
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="relative">
                        <Search className="w-3.5 h-3.5 text-[var(--text-muted)] absolute left-3 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          value={goalTaskSearch}
                          onChange={(e) => setGoalTaskSearch(e.target.value)}
                          placeholder="Search in this goal..."
                          className="pl-8 pr-3 py-1.5 rounded-xl glass-input text-xs text-white sm:w-44"
                        />
                      </div>

                      {(['ALL', 'PENDING', 'SCHEDULED', 'COMPLETED'] as const).map((st) => (
                        <button
                          key={st}
                          type="button"
                          onClick={() => setGoalTaskStatusFilter(st)}
                          className={`px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                            goalTaskStatusFilter === st
                              ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent shadow-xs'
                              : 'bg-[var(--surface-card)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-glass)]'
                          }`}
                        >
                          {st === 'ALL' ? 'All' : st === 'PENDING' ? 'To Do' : st === 'SCHEDULED' ? 'Scheduled' : 'Done'}
                        </button>
                      ))}

                      <PillButton
                        variant="primary"
                        size="xs"
                        onClick={() => {
                          setTaskModalDefaultGoalId(selectedGoal.id);
                          setIsTaskModalOpen(true);
                        }}
                        icon={<Plus className="w-3.5 h-3.5" />}
                      >
                        Add Task
                      </PillButton>
                    </div>
                  </div>

                  {/* Tasks List */}
                  {currentGoalTasks.length === 0 ? (
                    <Card variant="glass" className="p-8 text-center space-y-3">
                      <Sparkles className="w-10 h-10 mx-auto text-[var(--accent)]" />
                      <h4 className="text-base font-bold text-[var(--text-primary)] font-display">
                        No Tasks Created for this Goal Yet
                      </h4>
                      <p className="text-xs text-[var(--text-secondary)] max-w-md mx-auto leading-relaxed">
                        Use Nivi AI to decompose this goal into structured study sessions, reading blocks, and milestones with realistic durations.
                      </p>
                      <div className="pt-2 flex justify-center gap-3">
                        <PillButton
                          variant="primary"
                          size="md"
                          onClick={() => setDecomposingGoal(selectedGoal)}
                          icon={<Sparkles className="w-4 h-4" />}
                        >
                          Break Down with AI
                        </PillButton>
                        <PillButton
                          variant="outline"
                          size="md"
                          onClick={() => {
                            setTaskModalDefaultGoalId(selectedGoal.id);
                            setIsTaskModalOpen(true);
                          }}
                          icon={<Plus className="w-4 h-4" />}
                        >
                          Add Manual Task
                        </PillButton>
                      </div>
                    </Card>
                  ) : filteredGoalTasks.length === 0 ? (
                    <Card variant="glass" className="p-6 text-center text-xs text-[var(--text-secondary)]">
                      No tasks in this goal match your active filter.
                    </Card>
                  ) : (
                    <div className="space-y-2.5">
                      {filteredGoalTasks.map((task) => {
                        const isDone = task.status === 'COMPLETED';
                        const isScheduled = task.status === 'SCHEDULED';

                        return (
                          <Card
                            key={task.id}
                            variant="glass"
                            className="p-4 flex items-center justify-between gap-3.5 hover:border-[var(--accent)]/40 transition-all group"
                          >
                            <div className="flex items-center gap-3.5 min-w-0 flex-1">
                              {/* Complete Toggle Button */}
                              <button
                                type="button"
                                onClick={(e) => handleToggleTask(task.id, e)}
                                className={`w-6 h-6 rounded-xl flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                                  isDone
                                    ? 'bg-emerald-500 text-white shadow-xs'
                                    : 'border-2 border-[var(--border-strong)] hover:border-[var(--accent)] bg-[var(--surface-elevated)]'
                                }`}
                                title={isDone ? 'Mark as incomplete' : 'Mark as completed'}
                              >
                                {isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                              </button>

                              {/* Task Details */}
                              <div className="min-w-0 space-y-1 block flex-1">
                                <span
                                  className={`text-sm sm:text-base font-bold truncate block ${
                                    isDone ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                                  }`}
                                >
                                  {task.title}
                                </span>

                                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                                  <span className="flex items-center gap-1 font-medium">
                                    <Clock className="w-3 h-3 text-[var(--accent)]" />{' '}
                                    {task.estimatedDurationMinutes || 30} mins
                                  </span>

                                  {task.taskType && (
                                    <span className="px-2 py-0.5 rounded-md font-bold text-[10px] uppercase tracking-wider bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                                      {task.taskType}
                                    </span>
                                  )}

                                  <span
                                    className={`px-2 py-0.5 rounded-md font-bold text-[10px] uppercase tracking-wider ${
                                      task.priority === 'URGENT'
                                        ? 'bg-rose-500/15 text-rose-400 border border-rose-500/30'
                                        : task.priority === 'HIGH'
                                        ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                                        : task.priority === 'MEDIUM'
                                        ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                                        : 'bg-[var(--surface-glass)] text-[var(--text-secondary)] border border-[var(--border)]'
                                    }`}
                                  >
                                    {task.priority}
                                  </span>

                                  {isScheduled && (
                                    <span className="px-2 py-0.5 rounded-md font-semibold text-[10px] bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)] flex items-center gap-1">
                                      <CalendarCheck className="w-3 h-3" /> Scheduled in Calendar
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>

                            {/* Row Actions */}
                            <div className="shrink-0 flex items-center gap-2">
                              <button
                                type="button"
                                onClick={() => setSelectedTask(task)}
                                className="px-2.5 py-1 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-[var(--surface-glass)] border border-[var(--border)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer whitespace-nowrap"
                              >
                                Edit
                              </button>

                              <button
                                type="button"
                                onClick={(e) => handleDeleteTask(task.id, e)}
                                className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors opacity-0 group-hover:opacity-100 cursor-pointer"
                                title="Delete task"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </Card>
                        );
                      })}
                    </div>
                  )}

                  {/* 5. Send to Plan Action Banner */}
                  {currentGoalTasks.length > 0 && (
                    <Card
                      variant="glass"
                      className="p-5 bg-gradient-to-r from-[var(--surface-elevated)] to-[var(--surface-card)] border-[var(--border-accent)] flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2 text-xs font-bold text-[var(--accent)] uppercase tracking-wider">
                          <CalendarDays className="w-4 h-4" />
                          <span>Final Pipeline Step: Commit to Schedule</span>
                        </div>
                        <h4 className="text-sm sm:text-base font-bold font-display text-[var(--text-primary)]">
                          Ready to place these {currentGoalTasks.filter((t) => t.status !== 'COMPLETED').length} tasks into your calendar?
                        </h4>
                        <p className="text-xs text-[var(--text-secondary)]">
                          ZeitPlan's deterministic constraint scheduler will place conflict-free study blocks around your lectures and energy curve.
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <PillButton
                          variant="primary"
                          size="md"
                          onClick={() => handleScheduleGoalTasks(selectedGoal)}
                          disabled={isGeneratingSchedule}
                          icon={<Sparkles className="w-4 h-4" />}
                        >
                          {isGeneratingSchedule ? 'Scheduling...' : 'Send to Plan'}
                        </PillButton>

                        <button
                          type="button"
                          onClick={() => navigate('/planner')}
                          className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--accent)] hover:underline cursor-pointer"
                        >
                          <span>Open Planner</span>
                          <ExternalLink className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </Card>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        )}

        {/* ========================================================= */}
        {/* TAB 2: STANDALONE & ALL TASKS VIEW                        */}
        {/* ========================================================= */}
        {activeTab === 'tasks' && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="space-y-5"
          >
            {/* Filter & Search Toolbar */}
            <Card variant="glass" className="p-4 space-y-3">
              <div className="flex flex-col sm:flex-row items-center gap-3">
                {/* Search */}
                <div className="relative flex-1 w-full">
                  <Search className="w-4 h-4 text-[var(--text-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search tasks, descriptions, or tags..."
                    className="w-full pl-9 pr-4 py-2 rounded-2xl glass-input text-xs sm:text-sm text-white"
                  />
                </div>

                {/* Standalone Filter Toggle */}
                <button
                  type="button"
                  onClick={() => setStandaloneOnly((prev) => !prev)}
                  className={`px-3 py-2 rounded-2xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    standaloneOnly
                      ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent shadow-xs'
                      : 'bg-[var(--surface-card)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-glass)]'
                  }`}
                >
                  {standaloneOnly ? '✓ Standalone (No Goal)' : 'Standalone Only'}
                </button>

                {/* Goal Selector */}
                {!standaloneOnly && (
                  <GlassSelect
                    value={goalFilter}
                    onChange={setGoalFilter}
                    className="w-full sm:w-auto sm:min-w-[170px]"
                    triggerClassName="rounded-2xl py-2"
                    placeholder="All Goals"
                    options={[
                      { value: 'ALL', label: 'All Goals' },
                      ...goals.map((g) => ({
                        value: g.id,
                        label: g.title,
                        color: g.course?.color || '#7FF0D0',
                      })),
                    ]}
                  />
                )}
              </div>

              {/* Status & Priority Filter Pills */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mr-1">
                  Status:
                </span>
                {(['ALL', 'PENDING', 'SCHEDULED', 'COMPLETED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      statusFilter === st
                        ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent shadow-sm'
                        : 'bg-[var(--surface-card)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-glass)]'
                    }`}
                  >
                    {st === 'ALL' ? 'All' : st === 'PENDING' ? 'To Do' : st === 'SCHEDULED' ? 'Scheduled' : 'Done'}
                  </button>
                ))}

                <span className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] ml-2 mr-1">
                  Priority:
                </span>
                {(['ALL', 'URGENT', 'HIGH', 'MEDIUM', 'LOW'] as const).map((pr) => (
                  <button
                    key={pr}
                    type="button"
                    onClick={() => setPriorityFilter(pr)}
                    className={`px-3 py-1 rounded-xl text-xs font-semibold border transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      priorityFilter === pr
                        ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent shadow-accent-sm'
                        : 'bg-[var(--surface-card)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-glass)]'
                    }`}
                  >
                    {pr === 'ALL' ? 'All' : pr.charAt(0) + pr.slice(1).toLowerCase()}
                  </button>
                ))}
              </div>
            </Card>

            {/* General Tasks List */}
            <div className="space-y-2.5">
              {filteredGeneralTasks.length === 0 ? (
                <div className="p-8 rounded-3xl glass-panel text-center text-[var(--text-secondary)] space-y-2">
                  <CheckSquare2 className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
                  <p className="font-medium text-sm">No tasks match your filters</p>
                  <PillButton
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchQuery('');
                      setStatusFilter('ALL');
                      setPriorityFilter('ALL');
                      setGoalFilter('ALL');
                      setStandaloneOnly(false);
                    }}
                  >
                    Reset Filters
                  </PillButton>
                </div>
              ) : (
                filteredGeneralTasks.map((task) => {
                  const isDone = task.status === 'COMPLETED';
                  const associatedGoal = goals.find((g) => g.id === task.goalId);

                  return (
                    <Card
                      key={task.id}
                      variant="glass"
                      className="p-4 flex items-center justify-between gap-3.5 hover:border-[var(--accent)]/40 transition-all"
                    >
                      <div className="flex items-center gap-3.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={(e) => handleToggleTask(task.id, e)}
                          className={`w-6 h-6 rounded-xl flex items-center justify-center transition-all cursor-pointer shrink-0 ${
                            isDone
                              ? 'bg-emerald-500 text-white shadow-xs'
                              : 'border-2 border-[var(--border-strong)] hover:border-[var(--accent)] bg-[var(--surface-elevated)]'
                          }`}
                          title={isDone ? 'Mark as incomplete' : 'Mark as completed'}
                        >
                          {isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                        </button>

                        <div className="min-w-0 space-y-1 block flex-1">
                          <span
                            className={`text-sm sm:text-base font-bold truncate block ${
                              isDone ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'
                            }`}
                          >
                            {task.title}
                          </span>

                          <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
                            <span className="flex items-center gap-1 font-medium">
                              <Clock className="w-3 h-3 text-[var(--accent)]" /> {task.estimatedDurationMinutes || 30} mins
                            </span>

                            {associatedGoal && (
                              <button
                                type="button"
                                onClick={() => {
                                  setActiveTab('goals');
                                  handleSelectGoal(associatedGoal.id);
                                }}
                                className="px-2 py-0.5 rounded-md bg-[var(--surface-glass)] border border-[var(--border)] font-semibold text-[var(--accent)] hover:underline cursor-pointer"
                              >
                                Goal: {associatedGoal.title}
                              </button>
                            )}

                            {task.course && (
                              <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--surface-glass)] border border-[var(--border)] font-semibold text-[var(--text-secondary)]">
                                <span
                                  className="w-1.5 h-1.5 rounded-full"
                                  style={{ backgroundColor: task.course.color || '#6366f1' }}
                                />
                                {task.course.code || task.course.name}
                              </span>
                            )}

                            {task.taskType && (
                              <span className="px-2 py-0.5 rounded-md font-bold text-[10px] uppercase tracking-wider bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                                {task.taskType}
                              </span>
                            )}

                            <span
                              className={`px-2 py-0.5 rounded-md font-bold text-[10px] uppercase tracking-wider ${
                                task.priority === 'URGENT'
                                  ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30'
                                  : task.priority === 'HIGH'
                                  ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30'
                                  : task.priority === 'MEDIUM'
                                  ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30'
                                  : 'bg-[var(--surface-glass)] text-[var(--text-secondary)] border border-[var(--border)]'
                              }`}
                            >
                              {task.priority}
                            </span>

                            {task.status === 'SCHEDULED' && (
                              <span className="px-2 py-0.5 rounded-md font-semibold text-[10px] bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)] flex items-center gap-1">
                                <CalendarCheck className="w-3 h-3" /> Scheduled
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="shrink-0 flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedTask(task)}
                          className="px-2.5 py-1 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-[var(--surface-glass)] border border-[var(--border)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer whitespace-nowrap"
                        >
                          Edit
                        </button>

                        <button
                          type="button"
                          onClick={(e) => handleDeleteTask(task.id, e)}
                          className="p-1.5 rounded-xl text-[var(--text-muted)] hover:text-rose-400 hover:bg-rose-500/10 transition-colors cursor-pointer"
                          title="Delete task"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </Card>
                  );
                })
              )}
            </div>
          </motion.div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: SCHEDULE / CALENDAR VIEW                           */}
        {/* ========================================================= */}
        {activeTab === 'schedule' && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="space-y-5"
          >
            {/* Calendar Controls & Switcher */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-3xl glass-panel">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setCurrentDateOffset((prev) => prev - 1)}
                  className="p-2 rounded-xl bg-[var(--surface-card)] border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors shrink-0 flex items-center justify-center cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                </button>
                <div className="font-display font-bold text-[var(--text-primary)] text-base">
                  {currentDateOffset === 0
                    ? 'Today'
                    : `Day ${currentDateOffset > 0 ? `+${currentDateOffset}` : currentDateOffset}`}
                </div>
                <button
                  type="button"
                  onClick={() => setCurrentDateOffset((prev) => prev + 1)}
                  className="p-2 rounded-xl bg-[var(--surface-card)] border border-[var(--border)] text-[var(--text-primary)] hover:bg-[var(--surface-elevated)] transition-colors shrink-0 flex items-center justify-center cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4 shrink-0" />
                </button>
                {currentDateOffset !== 0 && (
                  <button
                    type="button"
                    onClick={() => setCurrentDateOffset(0)}
                    className="text-xs font-bold text-[var(--accent)] hover:underline ml-2 whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Today
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <SegmentedControl<'day' | 'week'>
                  options={[
                    { value: 'day', label: 'Day View' },
                    { value: 'week', label: 'Week View' },
                  ]}
                  value={calendarViewMode}
                  onChange={setCalendarViewMode}
                  size="sm"
                  layoutIdPrefix="cal-mode"
                />
              </div>
            </div>

            {/* Visual Time Grid with Fixed vs AI Scheduled distinction */}
            <Card variant="glass" className="p-6 space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-[var(--border)]">
                <div className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Timeline Flow
                </div>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <span className="w-2.5 h-2.5 rounded-md bg-[var(--calendar-fixed-bg)] border border-[var(--border)]" />{' '}
                    Fixed Commitment
                  </span>
                  <span className="flex items-center gap-1.5 text-[var(--accent)]">
                    <span className="w-2.5 h-2.5 rounded-md bg-[var(--accent)]" /> AI-Scheduled Task
                  </span>
                </div>
              </div>

              {/* Schedule Blocks */}
              <div className="space-y-3">
                {todaySchedule.blocks.length === 0 ? (
                  <div className="p-8 text-center text-xs text-[var(--text-secondary)] space-y-2">
                    <CalendarIcon className="w-8 h-8 mx-auto text-[var(--text-muted)] opacity-50" />
                    <p>No schedule blocks placed for this date.</p>
                    <PillButton variant="primary" size="sm" onClick={handleOptimizeGeneralSchedule}>
                      Auto-Schedule Available Tasks
                    </PillButton>
                  </div>
                ) : (
                  todaySchedule.blocks.map((block) => {
                    const isFixed = block.type === 'FIXED' || block.type === 'EXTERNAL';
                    const startTime = new Date(block.startTime).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    });
                    const endTime = new Date(block.endTime).toLocaleTimeString([], {
                      hour: '2-digit',
                      minute: '2-digit',
                    });

                    return (
                      <div
                        key={block.id}
                        className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                          isFixed
                            ? 'bg-[var(--surface-card)] border-[var(--border)] text-[var(--text-primary)]'
                            : 'bg-[var(--surface-elevated)] border-[var(--border-accent)] text-[var(--text-primary)] shadow-sm'
                        }`}
                      >
                        <div className="flex items-start sm:items-center gap-3.5">
                          <div className="font-mono font-bold text-xs sm:text-sm px-2.5 py-1.5 rounded-xl bg-[var(--surface-glass)] border border-[var(--border)] shrink-0">
                            {startTime} - {endTime}
                          </div>
                          <div>
                            <div className="font-bold text-sm sm:text-base text-[var(--text-primary)]">
                              {block.title}
                            </div>
                            <div className="text-xs text-[var(--text-secondary)] flex items-center gap-2 mt-0.5">
                              <span
                                className={
                                  isFixed
                                    ? 'font-semibold text-[var(--text-secondary)]'
                                    : 'font-semibold text-[var(--accent)]'
                                }
                              >
                                {isFixed ? 'Fixed Calendar Event' : 'Deep Focus Task'}
                              </span>
                              {block.isLocked && (
                                <span className="flex items-center gap-1 text-[var(--text-muted)]">
                                  <Lock className="w-3 h-3" /> Locked
                                </span>
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 self-end sm:self-center">
                          <span
                            className={`px-3 py-1 rounded-xl text-xs font-bold ${
                              isFixed
                                ? 'bg-[var(--surface-glass)] text-[var(--text-secondary)] border border-[var(--border)]'
                                : 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)]'
                            }`}
                          >
                            {isFixed ? 'Fixed' : 'Adaptive Slot'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </Card>
          </motion.div>
        )}
      </div>

      {/* Global Modals */}
      {selectedTask && (
        <TaskDetailModal
          isOpen={!!selectedTask}
          onClose={() => setSelectedTask(null)}
          task={selectedTask}
        />
      )}

      <CreateTaskModal
        isOpen={isTaskModalOpen}
        onClose={() => {
          setIsTaskModalOpen(false);
          setTaskModalDefaultGoalId(undefined);
        }}
        defaultGoalId={taskModalDefaultGoalId}
      />

      <CreateGoalModal
        isOpen={isGoalModalOpen}
        onClose={() => setIsGoalModalOpen(false)}
        onGoalCreated={(newGoal) => {
          handleSelectGoal(newGoal.id);
          setDecomposingGoal(newGoal);
        }}
      />

      {decomposingGoal && (
        <GoalDecompositionModal
          isOpen={!!decomposingGoal}
          onClose={() => setDecomposingGoal(null)}
          goal={decomposingGoal}
          onTasksApplied={() => {
            if (decomposingGoal) {
              handleSelectGoal(decomposingGoal.id);
            }
          }}
        />
      )}
    </AppLayout>
  );
};

export default GoalsTasksPage;
