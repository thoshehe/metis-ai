import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { Card, CardVariant } from '../components/ui/Card';
import { TagChip, TagCategory } from '../components/ui/TagChip';
import { GlassButton } from '../components/ui/GlassButton';
import { ProgressRing } from '../components/ui/ProgressRing';
import { TaskDetailModal } from './TaskDetailModal';
import { CreateTaskModal } from '../components/modals/CreateTaskModal';
import { CreateGoalModal } from '../components/modals/CreateGoalModal';
import { GoalDecompositionModal } from '../components/modals/GoalDecompositionModal';
import { useTasks } from '../hooks/useTasks';
import { useAuth } from '../hooks/useAuth';
import { useToast } from '../components/ui/ToastContext';
import { Task, Goal, TaskCategory } from '../types';
import { 
  Search, 
  Clock, 
  Play, 
  Pause, 
  RotateCcw, 
  Plus, 
  Flame,
  Compass
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

type FilterTab = 'all' | 'tasks' | 'goals' | 'habits';

interface PrioritizedCardItem {
  id: string;
  category: TagCategory;
  categoryLabel: string;
  title: string;
  variant: CardVariant;
  meta: string;
  progress?: number;
  timeRemaining?: string;
  type: 'task' | 'goal' | 'habit';
  originalItem?: Task | Goal;
}

function mapTaskCategoryToTag(cat?: TaskCategory): TagCategory {
  switch (cat) {
    case 'WORK': return 'work';
    case 'STUDY': case 'ASSIGNMENT': return 'study';
    case 'PROJECT': return 'goal';
    default: return 'default';
  }
}

function mapTagToCardVariant(tag: TagCategory): CardVariant {
  switch (tag) {
    case 'work': return 'work';
    case 'study': return 'study';
    case 'goal': return 'goal';
    default: return 'glass';
  }
}

export const HomePage: React.FC = () => {
  const navigate = useNavigate();
  const { tasks } = useTasks();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [activeFilter, setActiveFilter] = useState<FilterTab>('all');
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);
  const [selectedGoalForAI, setSelectedGoalForAI] = useState<Goal | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearchOpen, setIsSearchOpen] = useState(false);

  // Derived Focus & Metrics
  const activeTasks = tasks.filter((t) => t.status !== 'COMPLETED' && t.status !== 'SKIPPED');
  const currentFocusTask = activeTasks[0] || tasks[0];

  // Focus Timer State
  const initialDuration = (currentFocusTask?.estimatedDurationMinutes || 25) * 60;
  const [timerState, setTimerState] = useState<'idle' | 'running' | 'paused' | 'completed'>('idle');
  const [timeLeft, setTimeLeft] = useState<number>(initialDuration);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    if (timerState === 'idle' && currentFocusTask) {
      setTimeLeft((currentFocusTask.estimatedDurationMinutes || 25) * 60);
    }
  }, [currentFocusTask, timerState]);

  useEffect(() => {
    if (timerState === 'running') {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current!);
            setTimerState('completed');
            showToast('🎉 Focus session completed! Great job.', 'success');
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }

    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [timerState, showToast]);

  const handleStartTimer = () => {
    setTimerState('running');
    showToast('Focus timer started! ⏱️', 'info');
  };

  const handlePauseTimer = () => {
    setTimerState('paused');
  };

  const handleResetTimer = () => {
    setTimerState('idle');
    setTimeLeft((currentFocusTask?.estimatedDurationMinutes || 25) * 60);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // 2x2 Curated Grid Items — dynamically derived from real active tasks
  const prioritizedItems: PrioritizedCardItem[] = activeTasks.slice(0, 4).map((task) => {
    const tagCategory = mapTaskCategoryToTag(task.category);
    return {
      id: task.id,
      category: tagCategory,
      categoryLabel: task.category || 'Task',
      title: task.title,
      variant: mapTagToCardVariant(tagCategory),
      meta: [task.priority, task.deadline ? `Due ${new Date(task.deadline).toLocaleDateString()}` : null]
        .filter(Boolean).join(' \u2022 ') || 'No deadline',
      type: 'task' as const,
      originalItem: task,
    };
  });

  const filterTabs: { id: FilterTab; label: string }[] = [
    { id: 'all', label: 'All' },
    { id: 'tasks', label: 'Tasks' },
    { id: 'goals', label: 'Goals' },
    { id: 'habits', label: 'Habits' },
  ];

  const filteredCards = prioritizedItems.filter((item) => {
    if (activeFilter === 'all') return true;
    if (activeFilter === 'tasks' && item.type === 'task') return true;
    if (activeFilter === 'goals' && (item.type === 'goal' || item.category === 'study')) return true;
    if (activeFilter === 'habits' && (item.type === 'habit' || item.category === 'health')) return true;
    return false;
  });

  const handleCardAction = (item: PrioritizedCardItem) => {
    if (item.originalItem && 'courseId' in item.originalItem) {
      setSelectedTask(item.originalItem as Task);
    } else {
      showToast(`Viewing details for ${item.title}`, 'info');
    }
  };

  return (
    <AppLayout>
      {/* 1. Top Bar: Circular avatar, "Welcome back" + Alex, circular glass search icon top-right */}
      <header className="flex items-center justify-between py-4 mb-4 select-none">
        <div className="flex items-center gap-3.5">
          {/* Circular Avatar */}
          <div 
            onClick={() => navigate('/profile')}
            className="w-11 h-11 rounded-full bg-gradient-to-tr from-[#6C5CE7] to-[#8B7CF6] text-white font-bold flex items-center justify-center text-sm shadow-md shadow-[#6C5CE7]/30 ring-2 ring-white/20 cursor-pointer hover:scale-105 transition-transform"
          >
            {(user?.name?.charAt(0) || 'U').toUpperCase()}
          </div>
          <div>
            <span className="text-xs font-medium text-[#B8AFC9] block">Welcome back,</span>
            <span className="text-base font-bold text-white tracking-tight">{user?.name || 'User'}</span>
          </div>
        </div>

        {/* Circular Glass Search / Quick Action Icon */}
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
            variant="circle-icon"
            onClick={() => setIsSearchOpen(!isSearchOpen)}
            title="Search tasks and notes"
          >
            <Search className="w-4 h-4 text-white" />
          </GlassButton>
        </div>
      </header>

      {/* Expandable Search Input */}
      <AnimatePresence>
        {isSearchOpen && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-6 overflow-hidden"
          >
            <div className="relative">
              <Search className="w-4 h-4 text-[#B8AFC9] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search across tasks, courses, deadlines, and AI insights..."
                className="w-full pl-11 pr-4 py-3 rounded-full glass-input text-sm text-white placeholder-[#B8AFC9]/60 backdrop-blur-xl focus:outline-none focus:border-[#8B7CF6]"
                autoFocus
              />
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* 2. Headline: "Let's plan your day" (two lines, bold 36px) */}
      <section className="mb-6">
        <motion.h1 
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-[1.1]"
        >
          Let's plan<br />your day
        </motion.h1>
      </section>

      {/* 3. Horizontal Filter Pill Row: All | Tasks | Goals | Habits | Social */}
      <section className="mb-8">
        <div className="flex items-center gap-2 sm:gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {filterTabs.map((tab) => {
            const isActive = activeFilter === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveFilter(tab.id)}
                className={`px-4 sm:px-5 py-2 rounded-full text-xs sm:text-sm font-semibold transition-all duration-200 select-none cursor-pointer shrink-0 whitespace-nowrap ${
                  isActive
                    ? 'bg-white text-[#0F0A17] shadow-lg shadow-white/20'
                    : 'bg-white/06 backdrop-blur-xl border border-white/10 text-[#B8AFC9] hover:text-white hover:bg-white/10'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. 2×2 Grid of Rounded-2xl Gradient Cards */}
      <section className="mb-10">
        {filteredCards.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
            {filteredCards.map((item, index) => (
              <motion.div
                key={item.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.08, duration: 0.3 }}
              >
                <Card
                  variant={item.variant}
                  className="h-48 sm:h-52 flex flex-col justify-between p-5 sm:p-6"
                >
                  {/* Top Row: Category Tag Pill (Top-Left) + White Circular Arrow-Out Icon (Top-Right) */}
                  <div className="flex items-center justify-between w-full">
                    <TagChip category={item.category} label={item.categoryLabel} size="sm" />
                    <GlassButton
                      variant="circle-arrow"
                      onClick={() => handleCardAction(item)}
                      title={`Open ${item.title}`}
                    />
                  </div>

                  {/* Bottom Row: Item Title (Bottom-Left) + Progress Ring / Time-Remaining Chip (Corner) */}
                  <div className="flex items-end justify-between gap-3 pt-4">
                    <div className="space-y-1">
                      <span className="text-[11px] font-medium text-[#B8AFC9] tracking-wide block">
                        {item.meta}
                      </span>
                      <h3 className="text-lg sm:text-xl font-bold text-white tracking-tight line-clamp-2">
                        {item.title}
                      </h3>
                    </div>

                    {/* Corner Visual: Progress Ring or Time Chip */}
                    {item.progress !== undefined && (
                      <div className="shrink-0 mb-0.5">
                        <ProgressRing
                          progress={item.progress}
                          size={40}
                          strokeWidth={3.5}
                          color={
                            item.category === 'health'
                              ? '#7FF0D0'
                              : item.category === 'study'
                              ? '#8B7CF6'
                              : '#FFB648'
                          }
                        />
                      </div>
                    )}

                    {item.timeRemaining && item.progress === undefined && (
                      <div className="shrink-0 px-2.5 py-1 rounded-full bg-white/10 border border-white/15 text-[11px] font-semibold text-white/90 whitespace-nowrap">
                        {item.timeRemaining}
                      </div>
                    )}
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        ) : (
          <div className="text-center py-12 text-[#B8AFC9]">
            <p className="text-lg font-semibold">No tasks scheduled for today</p>
            <p className="text-sm mt-1">Add tasks or let Nivi plan your day</p>
          </div>
        )}
      </section>

      {/* 5. Deep Work Live Focus Bar & AI Recommendations */}
      <section className="space-y-4 mb-6">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-white tracking-tight flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#8B7CF6]" />
            <span>Active Focus Session</span>
          </h2>
          <div className="flex items-center gap-2 shrink-0">
            <GlassButton
              variant="secondary"
              size="sm"
              onClick={() => setIsTaskModalOpen(true)}
              icon={<Plus className="w-3.5 h-3.5" />}
            >
              Add Task
            </GlassButton>
          </div>
        </div>

        {/* Live Timer Card */}
        <Card variant="glass" className="p-5 sm:p-6 bg-[#1C1330]/60 border-white/15">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-white/06 border border-white/10 flex items-center justify-center text-white shrink-0 font-mono text-xl font-bold tracking-tight">
                {formatTime(timeLeft)}
              </div>
              <div className="space-y-1">
                <span className="text-xs font-semibold text-[#8B7CF6] flex items-center gap-1.5">
                  <Flame className="w-3.5 h-3.5 text-[#FFB648]" />
                  <span>Current Deep Work Focus</span>
                </span>
                <h4 className="text-base sm:text-lg font-bold text-white">
                  {currentFocusTask?.title || 'No active task selected'}
                </h4>
              </div>
            </div>

            {/* Timer Actions */}
            <div className="flex items-center gap-2 self-end sm:self-center flex-wrap">
              {timerState !== 'running' ? (
                <GlassButton
                  variant="primary"
                  size="sm"
                  onClick={handleStartTimer}
                  icon={<Play className="w-3.5 h-3.5 fill-current" />}
                >
                  Start Focus
                </GlassButton>
              ) : (
                <GlassButton
                  variant="secondary"
                  size="sm"
                  onClick={handlePauseTimer}
                  icon={<Pause className="w-3.5 h-3.5 fill-current" />}
                >
                  Pause
                </GlassButton>
              )}

              <GlassButton
                variant="circle-icon"
                onClick={handleResetTimer}
                title="Reset Timer"
              >
                <RotateCcw className="w-3.5 h-3.5 text-[#B8AFC9]" />
              </GlassButton>
            </div>
          </div>
        </Card>
      </section>

      {/* Modals */}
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
          setSelectedGoalForAI({ id: 'temp', userId: 'user-1', title, targetDate: new Date().toISOString(), status: 'ACTIVE', createdAt: '', updatedAt: '' });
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
