import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { PillButton } from '../ui/PillButton';
import { useTasks } from '../../hooks/useTasks';
import { useGoals } from '../../hooks/useGoals';
import { useCourses } from '../../hooks/useCourses';
import { useToast } from '../ui/ToastContext';
import { TaskPriority, TaskType, TaskCategory, PreferredTime, TaskDifficulty } from '../../types';
import { Clock, Calendar, GraduationCap, Layers, Zap, Sun, Flag, Target } from 'lucide-react';
import { GlassSelect } from '../ui/GlassSelect';

export interface CreateTaskModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultGoalId?: string;
}

const PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: 'LOW', label: 'Low' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HIGH', label: 'High' },
  { value: 'URGENT', label: 'Urgent' },
];

const DURATIONS: { value: number; label: string }[] = [
  { value: 15, label: '15 minutes' },
  { value: 30, label: '30 minutes' },
  { value: 45, label: '45 minutes' },
  { value: 60, label: '60 minutes (1 hour)' },
  { value: 90, label: '90 minutes (1.5 hours)' },
  { value: 120, label: '120 minutes (2 hours)' },
  { value: 180, label: '180 minutes (3 hours)' },
];

const TASK_CATEGORIES: { value: TaskCategory; label: string }[] = [
  { value: 'STUDY', label: 'Study' },
  { value: 'ASSIGNMENT', label: 'Assignment' },
  { value: 'PROJECT', label: 'Project' },
  { value: 'PERSONAL', label: 'Personal' },
  { value: 'WORK', label: 'Work' },
  { value: 'OTHER', label: 'Other' },
];

const PREFERRED_TIMES: { value: PreferredTime; label: string }[] = [
  { value: 'ANY', label: 'Any Time' },
  { value: 'MORNING', label: 'Morning' },
  { value: 'AFTERNOON', label: 'Afternoon' },
  { value: 'EVENING', label: 'Evening' },
  { value: 'NIGHT', label: 'Night' },
];

const DIFFICULTIES: { value: TaskDifficulty; label: string }[] = [
  { value: 'EASY', label: 'Easy' },
  { value: 'MEDIUM', label: 'Medium' },
  { value: 'HARD', label: 'Hard' },
];

export const CreateTaskModal: React.FC<CreateTaskModalProps> = ({
  isOpen,
  onClose,
  defaultGoalId,
}) => {
  const { createTask, isCreatingTask } = useTasks();
  const { goals } = useGoals();
  const { courses } = useCourses();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [goalId, setGoalId] = useState(defaultGoalId || '');
  const [courseId, setCourseId] = useState('');
  const [category, setCategory] = useState<TaskCategory>('OTHER');
  const [taskType] = useState<TaskType>('STUDY');
  const [priority, setPriority] = useState<TaskPriority>('MEDIUM');
  const [duration, setDuration] = useState(60);
  const [preferredTime, setPreferredTime] = useState<PreferredTime>('ANY');
  const [difficulty, setDifficulty] = useState<TaskDifficulty>('MEDIUM');
  const [dueDate, setDueDate] = useState('');

  React.useEffect(() => {
    if (isOpen && defaultGoalId) {
      setGoalId(defaultGoalId);
    }
  }, [isOpen, defaultGoalId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      const deadlineIso = dueDate ? new Date(dueDate).toISOString() : undefined;
      await createTask({
        title: title.trim(),
        description: description.trim() || undefined,
        goalId: goalId || undefined,
        courseId: courseId || undefined,
        category,
        taskType,
        priority,
        estimatedDuration: duration,
        estimatedDurationMinutes: duration,
        deadline: deadlineIso,
        dueDate: deadlineIso,
        preferredTime,
        difficulty,
      });

      showToast(`Task "${title}" created and scheduled!`, 'success');
      setTitle('');
      setDescription('');
      setGoalId('');
      setCourseId('');
      setCategory('OTHER');
      setPriority('MEDIUM');
      setDuration(60);
      setPreferredTime('ANY');
      setDifficulty('MEDIUM');
      setDueDate('');
      onClose();
    } catch {
      showToast('Failed to create task', 'error');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Academic Task"
      subtitle="Define actionable focus blocks with category, course, duration, difficulty, and priorities."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Task Title */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Task Name <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Study Data Structures"
            className="w-full px-4 py-2.5 rounded-2xl glass-input text-white text-[var(--text-primary)] text-sm"
          />
        </div>

        {/* Task Description */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Description & Notes
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Key study deliverables, textbook chapters, or problem sets..."
            className="w-full px-4 py-2.5 rounded-2xl glass-input text-white text-[var(--text-primary)] text-sm resize-none"
          />
        </div>

        {/* Task Category */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            <Layers className="w-3.5 h-3.5 inline mr-1 text-[var(--accent)]" />
            Category
          </label>
          <div className="flex flex-wrap gap-1.5">
            {TASK_CATEGORIES.map((c) => {
              const isSelected = category === c.value;
              return (
                <button
                  key={c.value}
                  type="button"
                  onClick={() => setCategory(c.value)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                    isSelected
                      ? 'bg-indigo-500 text-white shadow-sm'
                      : 'bg-[var(--surface-card)] border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]'
                  }`}
                >
                  {c.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Course & Goal Association */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Course selection */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              <GraduationCap className="w-3.5 h-3.5 inline mr-1 text-[var(--accent)]" />
              Course
            </label>
            <GlassSelect
              value={courseId}
              onChange={setCourseId}
              placeholder="No Course (General)"
              options={[
                { value: '', label: 'No Course (General)' },
                ...courses.map((c) => ({
                  value: c.id,
                  label: c.code ? `${c.code} - ${c.name}` : c.name,
                  color: c.color,
                })),
              ]}
            />
          </div>

          {/* Goal selection */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              <Target className="w-3.5 h-3.5 inline mr-1 text-[var(--accent)]" />
              Associated Goal
            </label>
            <GlassSelect
              value={goalId}
              onChange={setGoalId}
              placeholder="No specific goal (Standalone)"
              options={[
                { value: '', label: 'No specific goal (Standalone)' },
                ...goals.map((g) => ({
                  value: g.id,
                  label: g.title,
                  color: g.course?.color || '#7FF0D0',
                })),
              ]}
            />
          </div>
        </div>

        {/* Priority & Duration Dropdowns */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Priority */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              <Flag className="w-3.5 h-3.5 inline mr-1 text-[var(--accent)]" />
              Priority Level
            </label>
            <GlassSelect
              value={priority}
              onChange={(val) => setPriority(val as TaskPriority)}
              options={PRIORITIES.map((p) => ({
                value: p.value,
                label: p.label,
                color:
                  p.value === 'URGENT'
                    ? '#EF4444'
                    : p.value === 'HIGH'
                    ? '#F97316'
                    : p.value === 'MEDIUM'
                    ? '#F59E0B'
                    : '#10B981',
              }))}
            />
          </div>

          {/* Duration selection */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              <Clock className="w-3.5 h-3.5 inline mr-1 text-[var(--accent)]" />
              Duration
            </label>
            <GlassSelect
              value={duration}
              onChange={(val) => setDuration(Number(val))}
              options={DURATIONS.map((d) => ({
                value: d.value,
                label: d.label,
              }))}
            />
          </div>
        </div>

        {/* Preferred Time & Difficulty */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {/* Preferred Time */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              <Sun className="w-3.5 h-3.5 inline mr-1 text-[var(--accent)]" />
              Preferred Time
            </label>
            <div className="flex flex-wrap gap-1.5">
              {PREFERRED_TIMES.map((pt) => {
                const isSelected = preferredTime === pt.value;
                return (
                  <button
                    key={pt.value}
                    type="button"
                    onClick={() => setPreferredTime(pt.value)}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[var(--accent)] text-[var(--accent-text)] shadow-sm'
                        : 'bg-[var(--surface-card)] border border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-elevated)]'
                    }`}
                  >
                    {pt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Difficulty */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
              <Zap className="w-3.5 h-3.5 inline mr-1 text-[var(--accent)]" />
              Difficulty
            </label>
            <div className="grid grid-cols-3 gap-1.5">
              {DIFFICULTIES.map((d) => {
                const isSelected = difficulty === d.value;
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => setDifficulty(d.value)}
                    className={`py-2 text-center rounded-xl text-xs font-bold border transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                      isSelected
                        ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent shadow-accent-sm'
                        : 'bg-[var(--surface-card)] border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-glass)]'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Due date */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            <Calendar className="w-3.5 h-3.5 inline mr-1 text-[var(--text-muted)]" />
            Target Deadline
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-2xl glass-input text-[var(--text-primary)] text-sm"
          />
        </div>

        {/* Form Actions */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-[var(--border)] flex-wrap">
          <PillButton type="button" variant="outline" size="sm" onClick={onClose}>
            Cancel
          </PillButton>
          <PillButton
            type="submit"
            variant="primary"
            size="md"
            disabled={!title.trim() || isCreatingTask}
          >
            {isCreatingTask ? 'Scheduling...' : 'Create & Schedule'}
          </PillButton>
        </div>
      </form>
    </Modal>
  );
};
