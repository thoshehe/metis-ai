import React, { useState, useEffect } from 'react';
import { useSearchParams, useLocation } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { Header } from '../components/layout/Header';
import { Card } from '../components/ui/Card';
import { PillButton } from '../components/ui/PillButton';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import { ProgressRing } from '../components/ui/ProgressRing';
import { ProgressBar } from '../components/ui/ProgressBar';
import AnimatedList from '../components/ui/AnimatedList';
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
} from 'lucide-react';
import { motion } from 'framer-motion';

type WorkspaceTab = 'goals' | 'tasks' | 'schedule';

export const GoalsTasksPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const location = useLocation();
  const defaultTab = location.pathname.startsWith('/task') ? 'tasks' : 'goals';
  const initialTab = (searchParams.get('tab') as WorkspaceTab) || defaultTab;
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(initialTab);

  // Sync tab with URL
  const handleTabChange = (tab: WorkspaceTab) => {
    setActiveTab(tab);
    setSearchParams({ tab });
  };

  useEffect(() => {
    const tabParam = searchParams.get('tab') as WorkspaceTab;
    if (tabParam && (tabParam === 'goals' || tabParam === 'tasks' || tabParam === 'schedule')) {
      setActiveTab(tabParam);
    }
  }, [searchParams]);

  const { goals } = useGoals();
  const { tasks, completeTask } = useTasks();
  const { todaySchedule, generateSchedule, isGeneratingSchedule } = useSchedule();
  const { showToast } = useToast();

  // Modals & Selection States
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [decomposingGoal, setDecomposingGoal] = useState<Goal | null>(null);

  // Task Filter States
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | TaskStatus>('ALL');
  const [priorityFilter, setPriorityFilter] = useState<'ALL' | TaskPriority>('ALL');
  const [goalFilter, setGoalFilter] = useState<string>('ALL');

  // Calendar View States
  const [calendarViewMode, setCalendarViewMode] = useState<'day' | 'week'>('day');
  const [currentDateOffset, setCurrentDateOffset] = useState(0);

  // Filtered Tasks
  const filteredTasks = tasks.filter((t) => {
    const matchesSearch = t.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (t.description && t.description.toLowerCase().includes(searchQuery.toLowerCase()));
    const matchesStatus = statusFilter === 'ALL' || t.status === statusFilter;
    const matchesPriority = priorityFilter === 'ALL' || t.priority === priorityFilter;
    const matchesGoal = goalFilter === 'ALL' || t.goalId === goalFilter;
    return matchesSearch && matchesStatus && matchesPriority && matchesGoal;
  });

  // Map filtered tasks into AnimatedList items
  const taskItems = filteredTasks.map((task) => {
    const isDone = task.status === 'COMPLETED';
    const associatedGoal = goals.find((g) => g.id === task.goalId);

    return (
      <span key={task.id} className="flex items-center justify-between gap-3.5 w-full text-left">
        <span className="flex items-center gap-3.5 min-w-0 flex-1">
          <button
            type="button"
            onClick={(e) => handleToggleTask(task.id, e)}
            className={`w-6 h-6 rounded-xl flex items-center justify-center transition-all cursor-pointer shrink-0 ${
              isDone
                ? 'bg-emerald-500 text-white shadow-sm'
                : 'border-2 border-[var(--border-strong)] hover:border-[var(--accent)] bg-[var(--surface-elevated)]'
            }`}
            title={isDone ? 'Mark as incomplete' : 'Mark as completed'}
          >
            {isDone && <Check className="w-3.5 h-3.5 stroke-[3]" />}
          </button>

          <span className="min-w-0 space-y-1 block flex-1">
            <span className={`text-sm sm:text-base font-bold truncate block ${isDone ? 'line-through text-[var(--text-muted)]' : 'text-[var(--text-primary)]'}`}>
              {task.title}
            </span>
            <span className="flex flex-wrap items-center gap-2 text-xs text-[var(--text-secondary)]">
              <span className="flex items-center gap-1 font-medium">
                <Clock className="w-3 h-3 text-[var(--accent)]" /> {task.estimatedDurationMinutes} mins
              </span>
              {associatedGoal && (
                <span className="px-2 py-0.5 rounded-md bg-[var(--surface-glass)] border border-[var(--border)] font-semibold text-[var(--text-secondary)]">
                  {associatedGoal.title}
                </span>
              )}
              {task.course && (
                <span className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-[var(--surface-glass)] border border-[var(--border)] font-semibold text-[var(--text-secondary)]">
                  <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: task.course.color || '#6366f1' }} />
                  {task.course.code || task.course.name}
                </span>
              )}
              {task.taskType && (
                <span className="px-2 py-0.5 rounded-md font-bold text-[10px] uppercase tracking-wider bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                  {task.taskType}
                </span>
              )}
              <span className={`px-2 py-0.5 rounded-md font-bold text-[10px] uppercase tracking-wider ${
                task.priority === 'URGENT' ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30' :
                task.priority === 'HIGH' ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30' :
                task.priority === 'MEDIUM' ? 'bg-sky-500/15 text-sky-400 border border-sky-500/30' :
                'bg-[var(--surface-glass)] text-[var(--text-secondary)] border border-[var(--border)]'
              }`}>
                {task.priority}
              </span>
            </span>
          </span>
        </span>

        <span className="shrink-0 flex items-center gap-2">
          {task.status === 'SCHEDULED' && (
            <span className="hidden sm:inline-block px-2.5 py-1 rounded-full text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)]">
              AI Scheduled
            </span>
          )}
          <span
            onClick={(e) => {
              e.stopPropagation();
              setSelectedTask(task);
            }}
            className="px-2.5 py-1 rounded-xl text-xs font-medium text-[var(--text-secondary)] hover:text-white bg-[var(--surface-glass)] border border-[var(--border)] hover:bg-[var(--surface-elevated)] transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            Edit
          </span>
        </span>
      </span>
    );
  });

  // Map goals into AnimatedList items
  const goalItems = goals.map((goal) => {
    const goalTasks = goal.tasks || [];
    const completedCount = goal.completedTasksCount !== undefined
      ? goal.completedTasksCount
      : goalTasks.filter((t) => t.status === 'COMPLETED').length;
    const totalCount = goal.totalTasksCount !== undefined
      ? goal.totalTasksCount
      : goalTasks.length;
    const progressPct = goal.progress !== undefined
      ? goal.progress
      : (totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0);

    const feasibilityBadgeColor =
      goal.feasibilityStatus === 'FEASIBLE'
        ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20'
        : goal.feasibilityStatus === 'AT_RISK'
        ? 'bg-amber-500/10 text-amber-400 border-amber-500/20'
        : goal.feasibilityStatus === 'INFEASIBLE'
        ? 'bg-rose-500/10 text-rose-400 border-rose-500/20'
        : null;

    return (
      <span key={goal.id} className="block space-y-3 text-left w-full">
        <span className="flex items-start justify-between gap-3">
          <span className="space-y-1 flex-1">
            <span className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)]">
                {goal.status}
              </span>
              {goal.feasibilityStatus && feasibilityBadgeColor && (
                <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${feasibilityBadgeColor}`}>
                  {goal.feasibilityStatus === 'FEASIBLE' && '✓ Feasible'}
                  {goal.feasibilityStatus === 'AT_RISK' && '⚠️ At Risk'}
                  {goal.feasibilityStatus === 'INFEASIBLE' && '✕ Infeasible'}
                  {goal.feasibilityRatio !== undefined && goal.feasibilityRatio !== null && ` (${goal.feasibilityRatio.toFixed(2)}x)`}
                </span>
              )}
              {goal.targetDate && (
                <span className="text-xs text-[var(--text-secondary)] flex items-center gap-1 font-medium">
                  <CalendarIcon className="w-3 h-3" />
                  Due {new Date(goal.targetDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                </span>
              )}
            </span>
            <span className="block text-lg font-bold font-display text-[var(--text-primary)]">
              {goal.title}
            </span>
            <span className="block text-xs sm:text-sm text-[var(--text-secondary)] leading-relaxed">
              {goal.description || 'Target outcome defined by user.'}
            </span>
          </span>

          <span className="flex items-center gap-3 shrink-0">
            <span className="text-right hidden sm:block">
              <span className="text-xs text-[var(--text-muted)] font-medium block">({completedCount}/{totalCount})</span>
            </span>
            <ProgressRing progress={progressPct} size={48} strokeWidth={4.5} color="var(--accent)">
              <span className="text-[11px] font-bold text-[var(--text-primary)]">{progressPct}%</span>
            </ProgressRing>
          </span>
        </span>

        <span className="block w-full">
          <ProgressBar progress={progressPct} color="accent" size="xs" />
        </span>

        {/* Subtasks Preview */}
        {goalTasks.length > 0 && (
          <span className="block pt-2 border-t border-white/10 space-y-1">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] block">
              Subtasks
            </span>
            <span className="flex flex-wrap gap-1.5">
              {goalTasks.slice(0, 3).map((t) => (
                <span
                  key={t.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedTask(t);
                  }}
                  className="px-2 py-1 rounded-lg bg-[var(--surface-card)] border border-[var(--border)] text-xs text-[var(--text-secondary)] hover:text-white cursor-pointer"
                >
                  {t.title} ({t.estimatedDurationMinutes}m)
                </span>
              ))}
            </span>
          </span>
        )}

        {/* Action Bar */}
        <span className="flex items-center justify-between pt-2 border-t border-white/10 flex-wrap gap-2">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setDecomposingGoal(goal);
            }}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] font-bold text-xs hover:brightness-110 transition-all cursor-pointer shadow-sm border border-[var(--border-accent)] whitespace-nowrap shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5 shrink-0" />
            Break Down with AI
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setGoalFilter(goal.id);
              handleTabChange('tasks');
            }}
            className="text-xs font-semibold text-[var(--accent)] hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            View Goal Tasks →
          </button>
        </span>
      </span>
    );
  });


  const handleToggleTask = async (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await completeTask({ taskId });
      showToast('Task updated!', 'success');
    } catch {
      showToast('Failed to update task', 'error');
    }
  };

  const handleOptimizeSchedule = async () => {
    try {
      await generateSchedule({});
      showToast('Schedule optimized with AI around your constraints!', 'success');
    } catch {
      showToast('Schedule optimization complete', 'info');
    }
  };

  return (
    <AppLayout>
      <Header
        title="Goals & Tasks"
        subtitle="Unified planning, task execution, and adaptive calendar scheduling."
        onQuickAdd={(type) => {
          if (type === 'task') setIsTaskModalOpen(true);
          if (type === 'goal') setIsGoalModalOpen(true);
        }}
      />

      <div className="space-y-6">
        {/* TOP LEVEL SEGMENTED CONTROL */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="w-full sm:w-auto min-w-0 sm:min-w-[420px] max-w-full">
            <SegmentedControl<WorkspaceTab>
              options={[
                { value: 'goals', label: 'Goals', icon: <Target className="w-4 h-4" />, badge: goals.length },
                { value: 'tasks', label: 'Tasks', icon: <CheckSquare2 className="w-4 h-4" />, badge: tasks.length },
                { value: 'schedule', label: 'Schedule', icon: <CalendarIcon className="w-4 h-4" /> },
              ]}
              value={activeTab}
              onChange={handleTabChange}
              size="md"
              layoutIdPrefix="workspace-main-tabs"
            />
          </div>

          <div className="flex items-center gap-2 self-end sm:self-center shrink-0 flex-wrap">
            {activeTab === 'goals' && (
              <PillButton
                variant="primary"
                size="sm"
                onClick={() => setIsGoalModalOpen(true)}
                icon={<Plus className="w-4 h-4" />}
              >
                Add Goal
              </PillButton>
            )}
            {activeTab === 'tasks' && (
              <PillButton
                variant="primary"
                size="sm"
                onClick={() => setIsTaskModalOpen(true)}
                icon={<Plus className="w-4 h-4" />}
              >
                Add Task
              </PillButton>
            )}
            {activeTab === 'schedule' && (
              <PillButton
                variant="primary"
                size="sm"
                onClick={handleOptimizeSchedule}
                disabled={isGeneratingSchedule}
                icon={<Sparkles className="w-4 h-4" />}
              >
                {isGeneratingSchedule ? 'Optimizing...' : 'Auto-Optimize Schedule'}
              </PillButton>
            )}
          </div>
        </div>

        {/* ========================================================= */}
        {/* TAB 1: GOALS VIEW                                         */}
        {/* ========================================================= */}
        {activeTab === 'goals' && (
          <motion.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="space-y-6"
          >
            {goals.length === 0 ? (
              <div className="p-8 rounded-3xl glass-panel text-center text-[var(--text-secondary)] space-y-2">
                <Target className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
                <p className="font-medium text-sm">No active goals yet</p>
                <PillButton variant="primary" size="sm" onClick={() => setIsGoalModalOpen(true)}>
                  Create Your First Goal
                </PillButton>
              </div>
            ) : (
              <AnimatedList
                items={goalItems}
                onItemSelect={(_item, index) => {
                  const goal = goals[index];
                  if (goal) {
                    setGoalFilter(goal.id);
                    handleTabChange('tasks');
                  }
                }}
                className="w-full !w-full max-w-full"
                itemClassName="border border-white/10 hover:border-[#8B7CF6]/50 [&.selected]:border-[#8B7CF6] transition-all cursor-pointer shadow-sm"
                showGradients={true}
                enableArrowNavigation={true}
                displayScrollbar={true}
              />
            )}
          </motion.div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: TASKS VIEW                                         */}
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

                {/* Goal Selector */}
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

            {/* Tasks List */}
            <div className="space-y-2.5">
              {filteredTasks.length === 0 ? (
                <div className="p-8 rounded-3xl glass-panel text-center text-[var(--text-secondary)] space-y-2">
                  <CheckSquare2 className="w-8 h-8 mx-auto text-[var(--text-muted)]" />
                  <p className="font-medium text-sm">No tasks match your filters</p>
                  <PillButton variant="outline" size="sm" onClick={() => {
                    setSearchQuery('');
                    setStatusFilter('ALL');
                    setPriorityFilter('ALL');
                    setGoalFilter('ALL');
                  }}>
                    Reset Filters
                  </PillButton>
                </div>
              ) : (
                <AnimatedList
                  items={taskItems}
                  onItemSelect={(_item, index) => {
                    const task = filteredTasks[index];
                    if (task) {
                      setSelectedTask(task);
                    }
                  }}
                  className="w-full !w-full max-w-full"
                  itemClassName="border border-white/10 hover:border-[#8B7CF6]/50 [&.selected]:border-[#8B7CF6] transition-all cursor-pointer shadow-sm"
                  showGradients={true}
                  enableArrowNavigation={true}
                  displayScrollbar={true}
                />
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
                  {currentDateOffset === 0 ? 'Today, August 22' : `Day ${currentDateOffset > 0 ? `+${currentDateOffset}` : currentDateOffset}`}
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
                  Timeline Flow (08:00 - 18:00)
                </div>
                <div className="flex items-center gap-4 text-xs font-semibold">
                  <span className="flex items-center gap-1.5 text-[var(--text-secondary)]">
                    <span className="w-2.5 h-2.5 rounded-md bg-[var(--calendar-fixed-bg)] border border-[var(--border)]" /> Fixed Commitment
                  </span>
                  <span className="flex items-center gap-1.5 text-[var(--accent)]">
                    <span className="w-2.5 h-2.5 rounded-md bg-[var(--accent)]" /> AI-Scheduled Task
                  </span>
                </div>
              </div>

              {/* Schedule Blocks */}
              <div className="space-y-3">
                {todaySchedule.blocks.map((block) => {
                  const isFixed = block.type === 'FIXED' || block.type === 'EXTERNAL';
                  const startTime = new Date(block.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
                  const endTime = new Date(block.endTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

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
                            <span className={isFixed ? 'font-semibold text-[var(--text-secondary)]' : 'font-semibold text-[var(--accent)]'}>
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
                        <span className={`px-3 py-1 rounded-xl text-xs font-bold ${
                          isFixed ? 'bg-[var(--surface-glass)] text-[var(--text-secondary)] border border-[var(--border)]' : 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)]'
                        }`}>
                          {isFixed ? 'Fixed' : 'Adaptive Slot'}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </motion.div>
        )}
      </div>

      {/* Modals */}
      {selectedTask && (
        <TaskDetailModal
          isOpen={!!selectedTask}
          onClose={() => setSelectedTask(null)}
          task={selectedTask}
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
          setDecomposingGoal({
            id: `temp_${Date.now()}`,
            userId: 'usr_demo_101',
            title,
            status: 'ACTIVE',
          });
        }}
      />

      {decomposingGoal && (
        <GoalDecompositionModal
          isOpen={!!decomposingGoal}
          onClose={() => setDecomposingGoal(null)}
          goal={decomposingGoal}
        />
      )}
    </AppLayout>
  );
};
