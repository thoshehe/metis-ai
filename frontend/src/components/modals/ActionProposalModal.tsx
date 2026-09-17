import React, { useEffect, useRef, useState, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  Sparkles, 
  X, 
  Trash2, 
  PlusCircle, 
  Edit3, 
  CheckCircle2, 
  Calendar, 
  Brain, 
  AlertTriangle,
  Loader2,
  Check,
  Clock,
  Tag
} from 'lucide-react';
import { PillButton } from '../ui/PillButton';
import { ProposedActionItem } from '../../types';

export interface ActionProposalModalProps {
  isOpen: boolean;
  proposalId: string;
  confirmationToken: string;
  actions: ProposedActionItem[];
  hasDeletions?: boolean;
  onConfirm: (proposalId: string, confirmationToken: string) => Promise<void>;
  onCancel: (proposalId: string) => Promise<void>;
  isConfirming?: boolean;
}

export const ActionProposalModal: React.FC<ActionProposalModalProps> = ({
  isOpen,
  proposalId,
  confirmationToken,
  actions,
  hasDeletions: propsHasDeletions,
  onConfirm,
  onCancel,
  isConfirming = false,
}) => {
  const modalRef = useRef<HTMLDivElement>(null);
  const confirmButtonRef = useRef<HTMLButtonElement>(null);
  const [internalLoading, setInternalLoading] = useState(false);

  const hasDeletions =
    propsHasDeletions ??
    actions.some((a) => a.type === 'DELETE_TASK' || a.type === 'DELETE_GOAL' || a.type === 'FORGET_MEMORY');

  const loading = isConfirming || internalLoading;

  // Handle Cancel
  const handleCancel = useCallback(async () => {
    if (loading) return;
    try {
      setInternalLoading(true);
      await onCancel(proposalId);
    } finally {
      setInternalLoading(false);
    }
  }, [loading, onCancel, proposalId]);

  // Handle Confirm
  const handleConfirm = useCallback(async () => {
    if (loading) return;
    try {
      setInternalLoading(true);
      await onConfirm(proposalId, confirmationToken);
    } finally {
      setInternalLoading(false);
    }
  }, [confirmationToken, loading, onConfirm, proposalId]);

  // Keyboard navigation & accessibility:
  // 1. Esc closes as cancel
  // 2. Enter confirms ONLY if there are NO deletions
  // 3. Focus trap within modal
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleCancel();
        return;
      }

      // If Enter is pressed: only submit if NO deletions exist
      if (e.key === 'Enter' && !hasDeletions && !loading) {
        // Prevent default if not inside an interactive element
        const target = e.target as HTMLElement;
        if (target.tagName !== 'BUTTON' && target.tagName !== 'TEXTAREA') {
          e.preventDefault();
          handleConfirm();
        }
      }

      // Focus trap
      if (e.key === 'Tab' && modalRef.current) {
        const focusableElements = modalRef.current.querySelectorAll<HTMLElement>(
          'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])'
        );
        const firstElement = focusableElements[0];
        const lastElement = focusableElements[focusableElements.length - 1];

        if (e.shiftKey) {
          if (document.activeElement === firstElement) {
            e.preventDefault();
            lastElement?.focus();
          }
        } else {
          if (document.activeElement === lastElement) {
            e.preventDefault();
            firstElement?.focus();
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleCancel, handleConfirm, hasDeletions, isOpen, loading]);

  // Body overflow locking
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
      // Auto-focus confirm button if safe, or modal container
      setTimeout(() => {
        confirmButtonRef.current?.focus();
      }, 50);
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  const getOperationBadge = (op: string) => {
    switch (op) {
      case 'DELETE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-500/15 text-rose-400 border border-rose-500/30">
            <Trash2 className="w-3 h-3" /> DELETE
          </span>
        );
      case 'CREATE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
            <PlusCircle className="w-3 h-3" /> CREATE
          </span>
        );
      case 'UPDATE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-500/15 text-amber-400 border border-amber-500/30">
            <Edit3 className="w-3 h-3" /> UPDATE
          </span>
        );
      case 'COMPLETE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-indigo-500/15 text-indigo-400 border border-indigo-500/30">
            <CheckCircle2 className="w-3 h-3" /> COMPLETE
          </span>
        );
      case 'SCHEDULE':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-purple-500/15 text-purple-400 border border-purple-500/30">
            <Calendar className="w-3 h-3" /> SCHEDULE
          </span>
        );
      case 'MEMORY':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-500/15 text-sky-400 border border-sky-500/30">
            <Brain className="w-3 h-3" /> MEMORY
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold bg-white/10 text-white border border-white/20">
            {op}
          </span>
        );
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={handleCancel}
            className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
            aria-hidden="true"
          />

          {/* Modal Container */}
          <motion.div
            ref={modalRef}
            initial={{ opacity: 0, scale: 0.95, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 16 }}
            transition={{ type: 'spring', damping: 28, stiffness: 380 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby="proposal-modal-title"
            className="relative w-full max-w-lg rounded-[24px] bg-[#1C1330]/95 backdrop-blur-2xl p-6 sm:p-7 shadow-2xl border border-white/15 z-10 my-auto max-h-[90vh] flex flex-col text-white overflow-hidden"
          >
            {/* Ambient purple glow behind header */}
            <div className="absolute top-0 right-0 w-48 h-48 bg-[var(--accent-soft)] rounded-full blur-3xl pointer-events-none -z-0" />

            {/* Header */}
            <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10 relative z-10">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-[var(--accent-soft)] border border-[var(--border-accent)] flex items-center justify-center text-[var(--accent)] shadow-accent-sm shrink-0">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 id="proposal-modal-title" className="text-lg sm:text-xl font-bold font-display tracking-tight text-white truncate">
                    Confirm Changes
                  </h3>
                  <p className="text-xs text-[#B8AFC9] mt-0.5">
                    These are the changes requested by you:
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleCancel}
                disabled={loading}
                className="rounded-full p-2 text-[#B8AFC9] hover:text-white hover:bg-white/10 transition-colors disabled:opacity-50 cursor-pointer shrink-0 flex items-center justify-center"
                aria-label="Close modal"
              >
                <X className="w-5 h-5 shrink-0" />
              </button>
            </div>

            {/* Destructive Warning Alert */}
            {hasDeletions && (
              <div className="mt-4 p-3 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-start gap-2.5 text-xs text-rose-200">
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="font-semibold text-rose-300 block mb-0.5">Destructive action required</strong>
                  This proposal includes item deletion. Please review carefully and click &quot;Confirm Changes&quot; to apply.
                </div>
              </div>
            )}

            {/* Action Items List */}
            <div className="my-4 space-y-3 overflow-y-auto max-h-[46vh] pr-1 no-scrollbar relative z-10">
              {actions.map((action, idx) => {
                const summary = action.displaySummary || {
                  operation: 'UPDATE',
                  entityType: 'TASK',
                  title: action.data?.title || action.target?.title || 'Item',
                };

                const details = summary.details || {};

                return (
                  <div
                    key={idx}
                    className="p-4 rounded-2xl bg-white/[0.05] border border-white/10 hover:border-white/20 transition-all space-y-2 shadow-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {getOperationBadge(summary.operation)}
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#7A7090]">
                        {summary.entityType}
                      </span>
                    </div>

                    <div className="text-sm font-semibold text-white leading-snug">
                      {summary.title}
                    </div>

                    {/* Action Details Grid */}
                    {Object.keys(details).length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-1 border-t border-white/5 text-xs text-[#B8AFC9]">
                        {details.taskType && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/5 border border-white/5">
                            <Tag className="w-3 h-3 text-[var(--accent)]" /> Type: {details.taskType === 'EXAM' ? 'Exam' : details.taskType.charAt(0) + details.taskType.slice(1).toLowerCase()}
                          </span>
                        )}
                        {details.estimatedDurationMinutes && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/5 border border-white/5">
                            <Clock className="w-3 h-3 text-[var(--accent)]" /> Duration: {details.estimatedDurationMinutes} minutes
                          </span>
                        )}
                        {details.priority && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/5 border border-white/5">
                            Priority: {details.priority}
                          </span>
                        )}
                        {details.dueDate && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/5 border border-white/5">
                            Due: {new Date(details.dueDate).toLocaleDateString()}
                          </span>
                        )}
                        {details.value && (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/5 border border-white/5 truncate max-w-xs">
                            Value: {details.value}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Confirmation Question & Actions */}
            <div className="pt-3 border-t border-white/10 relative z-10 space-y-3">
              <p className="text-xs font-medium text-center text-[#B8AFC9]">
                Are you sure you want to make these changes?
              </p>

              <div className="flex items-center justify-end gap-3 flex-wrap">
                <PillButton
                  type="button"
                  variant="outline"
                  size="md"
                  onClick={handleCancel}
                  disabled={loading}
                >
                  Cancel
                </PillButton>

                <PillButton
                  ref={confirmButtonRef}
                  type="button"
                  variant={hasDeletions ? 'danger' : 'primary'}
                  size="md"
                  onClick={handleConfirm}
                  disabled={loading}
                  icon={
                    loading ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : hasDeletions ? (
                      <Trash2 className="w-4 h-4" />
                    ) : (
                      <Check className="w-4 h-4" />
                    )
                  }
                >
                  {loading ? 'Applying...' : 'Confirm Changes'}
                </PillButton>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
