import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { PillButton } from '../ui/PillButton';
import { useGoals } from '../../hooks/useGoals';
import { useTasks } from '../../hooks/useTasks';
import { useToast } from '../ui/ToastContext';
import { DecomposeGoalResult, Goal } from '../../types';
import { Sparkles, Check, Clock, Calendar, ArrowRight, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';

export interface GoalDecompositionModalProps {
  isOpen: boolean;
  onClose: () => void;
  goal?: Goal | null;
  initialPrompt?: string;
  onTasksApplied?: (count: number) => void;
}

export const GoalDecompositionModal: React.FC<GoalDecompositionModalProps> = ({
  isOpen,
  onClose,
  goal,
  initialPrompt = '',
  onTasksApplied,
}) => {
  const { decomposeGoal, isDecomposing } = useGoals();
  const { createTask } = useTasks();
  const { showToast } = useToast();

  const [inputTitle, setInputTitle] = useState(goal?.title || initialPrompt || '');
  const [inputNotes, setInputNotes] = useState(goal?.description || '');
  const [result, setResult] = useState<DecomposeGoalResult | null>(null);
  const [selectedTasks, setSelectedTasks] = useState<Record<number, boolean>>({});
  const [isApplying, setIsApplying] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setInputTitle(goal?.title || initialPrompt || '');
      setInputNotes(goal?.description || '');
      setResult(null);
      setSelectedTasks({});
    }
  }, [isOpen, goal, initialPrompt]);

  const isRealGoal = Boolean(goal?.id && !goal.id.startsWith('temp_'));

  const handleDecompose = async () => {
    if (!inputTitle.trim()) return;

    try {
      const res = await decomposeGoal({
        goalId: isRealGoal ? goal?.id : undefined,
        goalTitle: inputTitle.trim(),
        goalDescription: inputNotes.trim() || undefined,
        courseId: goal?.courseId || undefined,
        targetDate: goal?.targetDate || new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString(),
      });

      setResult(res);
      // Select all generated tasks by default
      const initialSelection: Record<number, boolean> = {};
      res.tasks.forEach((_, idx) => {
        initialSelection[idx] = true;
      });
      setSelectedTasks(initialSelection);
      showToast('AI goal decomposition complete with personalized course context!', 'success');
    } catch {
      showToast('Decomposition failed. Please try again.', 'error');
    }
  };

  const toggleTask = (idx: number) => {
    setSelectedTasks((prev) => ({ ...prev, [idx]: !prev[idx] }));
  };

  const handleApplyToWorkspace = async () => {
    if (!result) return;
    setIsApplying(true);

    try {
      const tasksToCreate = result.tasks.filter((_, idx) => selectedTasks[idx]);
      
      for (const t of tasksToCreate) {
        await createTask({
          title: t.title,
          description: t.description,
          goalId: isRealGoal ? goal?.id : undefined,
          courseId: goal?.courseId,
          taskType: t.taskType || 'STUDY',
          priority: t.priority,
          estimatedDurationMinutes: t.estimatedDurationMinutes,
        });
      }

      showToast(`Added ${tasksToCreate.length} study tasks and scheduled milestones!`, 'success');
      setIsApplying(false);
      onTasksApplied?.(tasksToCreate.length);
      onClose();
    } catch {
      setIsApplying(false);
      showToast('Failed to apply tasks', 'error');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Break Down Goal with Real AI"
      subtitle="Transform high-level objectives into personalized milestones, task types, and calendar slots."
      maxWidth="2xl"
    >
      <div className="space-y-5">
        {/* Goal Input Header */}
        {!result && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Target Goal / Project
              </label>
              <input
                type="text"
                value={inputTitle}
                onChange={(e) => setInputTitle(e.target.value)}
                placeholder="e.g. Master Distributed Systems Consensus & Midterm Prep"
                className="w-full px-4 py-3 rounded-2xl glass-input text-white text-[var(--text-primary)] text-sm font-medium"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
                Additional Constraints & Exam Context (Optional)
              </label>
              <textarea
                rows={2}
                value={inputNotes}
                onChange={(e) => setInputNotes(e.target.value)}
                placeholder="e.g. Focus on Raft & Paxos, exam is in 5 days, prefer morning study windows"
                className="w-full px-4 py-2.5 rounded-2xl glass-input text-white text-[var(--text-primary)] text-sm resize-none"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 flex-wrap">
              <PillButton variant="outline" size="sm" onClick={onClose}>
                Cancel
              </PillButton>
              <PillButton
                variant="primary"
                size="md"
                onClick={handleDecompose}
                disabled={!inputTitle.trim() || isDecomposing}
                icon={<Sparkles className="w-4 h-4" />}
              >
                {isDecomposing ? 'Analyzing with Real LLM...' : 'Decompose with AI'}
              </PillButton>
            </div>
          </div>
        )}

        {/* AI Decomposed Result Preview */}
        {result && (
          <div className="space-y-4">
            {/* Summary Bar */}
            <div className="p-4 rounded-2xl bg-[var(--surface-elevated)] border border-[var(--border-accent)]">
              <div className="flex items-center gap-2 text-[var(--accent)] font-bold text-xs uppercase tracking-wider mb-1">
                <ShieldCheck className="w-4 h-4" /> AI Strategy & Summary
              </div>
              <p className="text-[var(--text-primary)] font-medium text-sm leading-relaxed mb-3">
                {result.summary}
              </p>
              <div className="flex flex-wrap items-center gap-4 text-xs text-[var(--text-secondary)] font-medium pt-2 border-t border-[var(--border)]">
                <span className="flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[var(--accent)]" /> Total Estimated: <strong>{result.estimatedTotalHours} hrs</strong>
                </span>
                <span className="flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-[var(--accent)]" /> Recommended Pace: <strong>{result.recommendedPace}</strong>
                </span>
              </div>
            </div>

            {/* Structured Milestones & Subtasks Hierarchy */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Decomposed Tasks & Schedule Blocks ({result.tasks.length})
                </h4>
                <span className="text-xs text-[var(--text-muted)]">
                  Click checkbox to toggle inclusion
                </span>
              </div>

              <div className="space-y-2.5 max-h-72 overflow-y-auto pr-1">
                {result.tasks.map((task, idx) => {
                  const isChecked = !!selectedTasks[idx];
                  return (
                    <motion.div
                      key={idx}
                      onClick={() => toggleTask(idx)}
                      whileHover={{ scale: 1.01 }}
                      className={`p-3.5 rounded-2xl border transition-all cursor-pointer select-none flex items-start gap-3 ${
                        isChecked
                          ? 'bg-[var(--surface-card)] border-[var(--border-accent)] shadow-sm'
                          : 'bg-[var(--surface-glass)] border-[var(--border)] opacity-60'
                      }`}
                    >
                      {/* Checkbox */}
                      <div className={`w-5 h-5 rounded-lg flex items-center justify-center mt-0.5 transition-colors ${
                        isChecked ? 'bg-[var(--accent)] text-[var(--accent-text)] font-bold' : 'border border-[var(--border-strong)] bg-[var(--surface-elevated)]'
                      }`}>
                        {isChecked && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>

                      {/* Content */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <h5 className="text-sm font-semibold text-[var(--text-primary)] truncate">
                            {task.title}
                          </h5>
                          <span className="px-2 py-0.5 rounded-full text-[11px] font-bold bg-[var(--surface-glass)] text-[var(--text-secondary)] border border-[var(--border)]">
                            {task.estimatedDurationMinutes}m
                          </span>
                        </div>
                        {task.description && (
                          <p className="text-xs text-[var(--text-secondary)] mt-0.5 line-clamp-2">
                            {task.description}
                          </p>
                        )}
                        <div className="flex flex-wrap items-center gap-2 mt-2">
                          <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                            task.priority === 'HIGH' ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30' :
                            task.priority === 'URGENT' ? 'bg-rose-500/15 text-rose-500 border border-rose-500/30' :
                            'bg-[var(--surface-glass)] text-[var(--text-secondary)] border border-[var(--border)]'
                          }`}>
                            {task.priority}
                          </span>
                          {task.taskType && (
                            <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
                              {task.taskType}
                            </span>
                          )}
                          <span className="text-[11px] text-[var(--text-muted)] flex items-center gap-1">
                            <ArrowRight className="w-3 h-3 text-[var(--accent)]" /> Day +{task.suggestedDayOffset ?? idx}
                          </span>
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>
            </div>

            {/* Actions */}
            <div className="flex items-center justify-between pt-3 border-t border-[var(--border)] flex-wrap gap-3">
              <button
                type="button"
                onClick={() => setResult(null)}
                className="text-xs text-[var(--text-secondary)] hover:text-[var(--text-primary)] underline font-medium cursor-pointer whitespace-nowrap shrink-0"
              >
                ← Back to edit goal input
              </button>

              <div className="flex items-center gap-2.5 flex-wrap">
                <PillButton variant="outline" size="sm" onClick={onClose}>
                  Cancel
                </PillButton>
                <PillButton
                  variant="primary"
                  size="md"
                  onClick={handleApplyToWorkspace}
                  disabled={isApplying}
                  icon={<Check className="w-4 h-4" />}
                >
                  {isApplying ? 'Applying to Schedule...' : 'Apply to Workspace & Schedule'}
                </PillButton>
              </div>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
};
