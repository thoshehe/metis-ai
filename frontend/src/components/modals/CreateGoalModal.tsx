import React, { useState } from 'react';
import { Modal } from '../ui/Modal';
import { PillButton } from '../ui/PillButton';
import { useGoals } from '../../hooks/useGoals';
import { useCourses } from '../../hooks/useCourses';
import { useToast } from '../ui/ToastContext';
import { Sparkles, Calendar, GraduationCap } from 'lucide-react';
import { GlassSelect } from '../ui/GlassSelect';

import { Goal } from '../../types';

export interface CreateGoalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenAIBreakdown?: (goalTitle: string) => void;
  onGoalCreated?: (goal: Goal) => void;
}

export const CreateGoalModal: React.FC<CreateGoalModalProps> = ({
  isOpen,
  onClose,
  onOpenAIBreakdown,
  onGoalCreated,
}) => {
  const { createGoal, isCreatingGoal } = useGoals();
  const { courses } = useCourses();
  const { showToast } = useToast();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [courseId, setCourseId] = useState('');
  const [targetDate, setTargetDate] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    try {
      const createdGoal = await createGoal({
        title: title.trim(),
        description: description.trim() || undefined,
        courseId: courseId || undefined,
        targetDate: targetDate ? new Date(targetDate).toISOString() : undefined,
      });

      showToast(`Goal "${title}" created successfully!`, 'success');
      const submittedTitle = title;
      setTitle('');
      setDescription('');
      setCourseId('');
      setTargetDate('');
      onClose();

      if (onGoalCreated && createdGoal) {
        onGoalCreated(createdGoal);
      } else if (onOpenAIBreakdown) {
        onOpenAIBreakdown(submittedTitle);
      }
    } catch {
      showToast('Failed to create goal', 'error');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create New Academic Goal"
      subtitle="Establish strategic objectives with clear timelines, course linkages, and milestones."
      maxWidth="lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Goal Title */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Goal Objective <span className="text-rose-500">*</span>
          </label>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Master Distributed Systems Consensus & Midterm Prep"
            className="w-full px-4 py-2.5 rounded-2xl glass-input text-white text-[var(--text-primary)] text-sm"
          />
        </div>

        {/* Course Association */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            <GraduationCap className="w-3.5 h-3.5 inline mr-1 text-[var(--accent)]" />
            Associated Course
          </label>
          <GlassSelect
            value={courseId}
            onChange={setCourseId}
            placeholder="No Course (General Goal)"
            options={[
              { value: '', label: 'No Course (General Goal)' },
              ...courses.map((c) => ({
                value: c.id,
                label: c.code ? `${c.code} - ${c.name}` : c.name,
                color: c.color,
              })),
            ]}
          />
        </div>

        {/* Goal Description */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            Why this matters & Scope
          </label>
          <textarea
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Define key syllabus modules, paper readings, and targets..."
            className="w-full px-4 py-2.5 rounded-2xl glass-input text-white text-[var(--text-primary)] text-sm resize-none"
          />
        </div>

        {/* Target Deadline */}
        <div>
          <label className="block text-xs font-bold uppercase tracking-wider text-[var(--text-muted)] mb-1.5">
            <Calendar className="w-3.5 h-3.5 inline mr-1 text-[var(--accent)]" />
            Target Completion Deadline
          </label>
          <input
            type="date"
            value={targetDate}
            onChange={(e) => setTargetDate(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-2xl glass-input text-[var(--text-primary)] text-sm"
          />
        </div>

        {/* AI Breakdown callout */}
        <div className="p-3.5 rounded-2xl bg-[var(--accent-soft)] border border-[var(--border-accent)] flex items-start gap-3">
          <div className="w-8 h-8 rounded-xl bg-[var(--accent)] text-[var(--accent-text)] flex items-center justify-center font-bold shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-bold text-[var(--text-primary)]">
              Instant AI Decomposition Available
            </div>
            <p className="text-xs text-[var(--text-secondary)] mt-0.5">
              ZeitPlan will automatically personalize decomposition using your course exam date and peak focus hours.
            </p>
          </div>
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
            disabled={!title.trim() || isCreatingGoal}
          >
            {isCreatingGoal ? 'Creating...' : 'Create Goal'}
          </PillButton>
        </div>
      </form>
    </Modal>
  );
};
