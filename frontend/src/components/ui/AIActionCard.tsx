import React from 'react';
import { motion } from 'framer-motion';
import { Sparkles, Check, ArrowRight, Clock, AlertTriangle, ShieldCheck } from 'lucide-react';
import { PillButton } from './PillButton';

export interface AIActionChangeItem {
  type: 'moved' | 'added' | 'optimized' | 'resolved';
  title: string;
  from?: string;
  to?: string;
  detail?: string;
}

export interface AIActionCardProps {
  id: string;
  title: string;
  whatChanged: string | string[] | AIActionChangeItem[];
  whyItChanged: string;
  whatIsAffected: string;
  applied?: boolean;
  status?: 'proposed' | 'applied' | 'failed';
  requiresConfirmation?: boolean;
  confirmationToken?: string;
  onApply?: () => void;
  onUndo?: () => void;
  onCustomize?: () => void;
  className?: string;
}

export const AIActionCard: React.FC<AIActionCardProps> = ({
  title,
  whatChanged,
  whyItChanged,
  whatIsAffected,
  applied = false,
  status,
  requiresConfirmation = false,
  onApply,
  onCustomize,
  className = '',
}) => {
  const isFailed = status === 'failed' || (!applied && title.toLowerCase().includes('failed'));
  const isApplied = applied || status === 'applied';

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl p-4.5 sm:p-5 bg-[var(--surface-elevated)] backdrop-blur-xl border ${
        isFailed ? 'border-rose-500/40' : 'border-[var(--border-accent)]'
      } shadow-xl relative overflow-hidden text-[var(--text-primary)] ${className}`}
    >
      {/* Subtle top ambient glow */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--accent-soft)] rounded-full blur-2xl pointer-events-none -z-0" />

      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-3.5 relative z-10 flex-wrap">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-7 h-7 rounded-xl bg-[var(--accent-soft)] border border-[var(--border-accent)] flex items-center justify-center text-[var(--accent)] shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <h4 className="text-sm font-bold font-display tracking-tight text-[var(--text-primary)] truncate">
            {title}
          </h4>
        </div>
        {isFailed ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-500 border border-rose-500/30 shrink-0">
            <AlertTriangle className="w-3 h-3" /> Failed
          </span>
        ) : isApplied ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 shrink-0">
            <Check className="w-3 h-3" /> Applied
          </span>
        ) : requiresConfirmation ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/15 text-amber-500 border border-amber-500/30 shrink-0">
            <AlertTriangle className="w-3 h-3" /> Requires Confirmation
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)] shrink-0">
            <ShieldCheck className="w-3 h-3" /> Smart Proposal
          </span>
        )}
      </div>

      {/* Diff / Details Grid */}
      <div className="space-y-2.5 text-xs sm:text-sm relative z-10 mb-4">
        {/* What Changed */}
        <div className="p-2.5 rounded-xl bg-[var(--surface-glass)] border border-[var(--border)]">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--accent)] mb-1 flex items-center gap-1">
            <ArrowRight className="w-3 h-3" /> What Changed
          </div>
          {typeof whatChanged === 'string' ? (
            <p className="text-[var(--text-primary)] font-medium leading-relaxed">{whatChanged}</p>
          ) : (
            <ul className="space-y-1">
              {whatChanged.map((item, idx) => (
                <li key={idx} className="text-[var(--text-primary)] flex items-start gap-1.5">
                  <span className="text-[var(--accent)] font-bold">•</span>
                  <span>
                    {typeof item === 'string' ? (
                      item
                    ) : (
                      <>
                        <strong className="font-semibold">{item.title}</strong>
                        {item.from && item.to && ` (${item.from} → ${item.to})`}
                        {item.detail && ` — ${item.detail}`}
                      </>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Why it changed */}
        <div className="p-2.5 rounded-xl bg-[var(--surface-glass)] border border-[var(--border)]">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-secondary)] mb-1 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Why It Changed
          </div>
          <p className="text-[var(--text-secondary)] leading-relaxed">{whyItChanged}</p>
        </div>

        {/* What will be affected */}
        <div className="p-2.5 rounded-xl bg-[var(--surface-glass)] border border-[var(--border)]">
          <div className="text-[11px] font-bold uppercase tracking-wider text-amber-500 mb-1 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> What Is Affected
          </div>
          <p className="text-[var(--text-secondary)] leading-relaxed">{whatIsAffected}</p>
        </div>
      </div>

      {/* Action Footer */}
      <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[var(--border)] relative z-10 flex-wrap">
        {onCustomize && !isApplied && !isFailed && (
          <button
            type="button"
            onClick={onCustomize}
            className="text-xs font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] px-3 py-1.5 rounded-xl hover:bg-[var(--surface-glass)] transition-colors whitespace-nowrap shrink-0"
          >
            Customize
          </button>
        )}
        {isFailed ? (
          <span className="text-xs text-rose-400 font-medium italic">Operation could not be applied to planner</span>
        ) : isApplied ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-400/90 py-1 shrink-0">
            <Check className="w-3.5 h-3.5 text-emerald-400" /> Saved to workspace
          </span>
        ) : (
          <PillButton
            variant="primary"
            size="sm"
            onClick={onApply}
            icon={<Check className="w-3.5 h-3.5" />}
            className="whitespace-nowrap shrink-0"
          >
            {requiresConfirmation ? 'Confirm Action' : 'Apply Changes'}
          </PillButton>
        )}
      </div>
    </motion.div>
  );
};
