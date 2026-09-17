import React, { useState } from 'react';
import { Modal } from '../components/ui/Modal';
import { PillButton } from '../components/ui/PillButton';
import { SegmentedControl } from '../components/ui/SegmentedControl';
import {
  Task,
  TaskPriority,
  TaskStatus,
  TaskType,
  TaskCategory,
  PreferredTime,
  TaskDifficulty,
} from '../types';
import { Clock, CheckCircle2, GraduationCap, Layers, Sun, Zap, Calendar } from 'lucide-react';
import { useTasks } from '../hooks/useTasks';
import { useCourses } from '../hooks/useCourses';
import { useToast } from '../components/ui/ToastContext';
import { GlassSelect } from '../components/ui/GlassSelect';

export interface TaskDetailModalProps {
  task: Task | null;
  isOpen: boolean;
  onClose: () => void;
}

const TASK_CATEGORIES: { value: TaskCategory; label: string }[] = [
  { value: 'STUDY', label: 'Study' },
  { value: 'ASSIGNMENT', label: 'Assignment' },
  { value: 'PROJECT', label: 'Project' },
  { value: 'PERSONAL', label: 'Personal' },
  { value: 'WORK', label: 'Work' },
  { value: 'OTHER', label: 'Other' },
];

const PREFERRED_TIMES: { value: PreferredTime; label: string }[] = [
  { value: 'ANY', label: 'Any' },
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

export const TaskDetailModal: React.FC<TaskDetailModalProps> = ({
  task,
  isOpen,
  onClose,
}) => {
  const { updateTask } = useTasks();
  const { courses } = useCourses();
  const { showToast } = useToast();

  if (!task) return null;

  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description || '');
  const [category, setCategory] = useState<TaskCategory>(task.category || 'OTHER');
  const [taskType] = useState<TaskType>(task.taskType || 'STUDY');
  const [courseId, setCourseId] = useState(task.courseId || '');
  const [priority, setPriority] = useState<TaskPriority>(task.priority);
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [estimatedMinutes, setEstimatedMinutes] = useState(task.estimatedDurationMinutes || task.estimatedDuration || 30);
  const [actualMinutes, setActualMinutes] = useState(task.actualDurationMinutes || task.estimatedDurationMinutes || 30);
  const [preferredTime, setPreferredTime] = useState<PreferredTime>(task.preferredTime || 'ANY');
  const [difficulty, setDifficulty] = useState<TaskDifficulty>(task.difficulty || 'MEDIUM');
  const [deadline, setDeadline] = useState(task.deadline ? task.deadline.slice(0, 10) : (task.dueDate ? task.dueDate.slice(0, 10) : ''));
  const [isSaving, setIsSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      const deadlineIso = deadline ? new Date(deadline).toISOString() : null;
      await updateTask({
        taskId: task.id,
        payload: {
          title,
          description,
          category,
          taskType,
          courseId: courseId || null,
          priority,
          status,
          estimatedDuration: estimatedMinutes,
          estimatedDurationMinutes: estimatedMinutes,
          actualDurationMinutes: actualMinutes,
          preferredTime,
          difficulty,
          deadline: deadlineIso,
          dueDate: deadlineIso,
        },
      });
      showToast('Task updated successfully', 'success');
      onClose();
    } catch {
      showToast('Failed to update task', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal 
      isOpen={isOpen} 
      onClose={onClose} 
      title="Task Details & Schedule Slot" 
      subtitle="Refine time estimates, category, preferred time, course association, and priorities."
      maxWidth="lg"
    >
      <form onSubmit={handleSave} className="space-y-4">
        {/* Title */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Task Title
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl glass-input text-white text-[var(--text-primary)] font-bold text-sm sm:text-base"
          />
        </div>

        {/* Task Category Badges */}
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

        {/* Course Association */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            <GraduationCap className="w-3.5 h-3.5 inline mr-1 text-[var(--accent)]" />
            Course Association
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

        {/* Description */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Notes & Acceptance Criteria
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full px-4 py-2.5 rounded-2xl glass-input text-white text-[var(--text-primary)] text-xs sm:text-sm resize-none"
            placeholder="Add relevant notes..."
          />
        </div>

        {/* Duration Sliders */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="p-3.5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)]">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)] mb-1">
              <span className="flex items-center gap-1.5 text-[var(--accent)]">
                <Clock className="w-3.5 h-3.5" /> Estimated Duration
              </span>
              <span className="font-bold text-[var(--text-primary)]">{estimatedMinutes}m</span>
            </div>
            <input
              type="range"
              min={15}
              max={180}
              step={15}
              value={estimatedMinutes}
              onChange={(e) => setEstimatedMinutes(Number(e.target.value))}
              className="w-full mt-2 accent-[var(--accent)] cursor-pointer"
            />
          </div>

          <div className="p-3.5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)]">
            <div className="flex items-center justify-between text-xs font-semibold text-[var(--text-secondary)] mb-1">
              <span className="flex items-center gap-1.5 text-emerald-500">
                <CheckCircle2 className="w-3.5 h-3.5" /> Actual Focus Logged
              </span>
              <span className="font-bold text-[var(--text-primary)]">{actualMinutes}m</span>
            </div>
            <input
              type="range"
              min={0}
              max={180}
              step={5}
              value={actualMinutes}
              onChange={(e) => setActualMinutes(Number(e.target.value))}
              className="w-full mt-2 accent-emerald-500 cursor-pointer"
            />
          </div>
        </div>

        {/* Preferred Time & Difficulty */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                    className={`px-2.5 py-1 text-xs font-bold rounded-xl transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[var(--accent)] text-[var(--accent-text)]'
                        : 'bg-[var(--surface-card)] border border-[var(--border)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {pt.label}
                  </button>
                );
              })}
            </div>
          </div>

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
                    className={`py-1.5 text-center text-xs font-bold rounded-xl border transition-all cursor-pointer whitespace-nowrap min-w-0 ${
                      isSelected
                        ? 'bg-[var(--accent)] text-[var(--accent-text)] border-transparent'
                        : 'bg-[var(--surface-card)] border-[var(--border)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Deadline */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            <Calendar className="w-3.5 h-3.5 inline mr-1 text-[var(--text-muted)]" />
            Deadline
          </label>
          <input
            type="date"
            value={deadline}
            onChange={(e) => setDeadline(e.target.value)}
            className="w-full px-3.5 py-2 rounded-2xl glass-input text-white text-[var(--text-primary)] text-sm"
          />
        </div>

        {/* Priority Segmented Control */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Priority
          </label>
          <SegmentedControl
            options={[
              { value: 'LOW', label: 'Low' },
              { value: 'MEDIUM', label: 'Medium' },
              { value: 'HIGH', label: 'High' },
              { value: 'URGENT', label: 'Urgent' },
            ]}
            value={priority}
            onChange={(val) => setPriority(val)}
            size="sm"
            layoutIdPrefix="priority-seg"
          />
        </div>

        {/* Status Switcher */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Execution Status
          </label>
          <SegmentedControl
            options={[
              { value: 'PENDING', label: 'To Do' },
              { value: 'IN_PROGRESS', label: 'In Progress' },
              { value: 'SCHEDULED', label: 'Scheduled' },
              { value: 'COMPLETED', label: 'Done' },
              { value: 'SKIPPED', label: 'Skipped' },
            ]}
            value={status}
            onChange={(val) => setStatus(val)}
            size="sm"
            layoutIdPrefix="status-seg"
          />
        </div>

        {/* Actions */}
        <div className="flex items-center justify-end gap-3 pt-3 border-t border-[var(--border)] flex-wrap">
          <PillButton variant="outline" size="sm" onClick={onClose}>
            Cancel
          </PillButton>
          <PillButton variant="primary" size="md" type="submit" disabled={isSaving}>
            {isSaving ? 'Saving...' : 'Save Changes'}
          </PillButton>
        </div>
      </form>
    </Modal>
  );
};
