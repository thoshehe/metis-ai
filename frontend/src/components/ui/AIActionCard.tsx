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
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-xl p-4 sm:p-5 bg-[#F7F4EB] border ${
        isFailed ? 'border-rose-300 bg-rose-50/40' : 'border-[#D4CDBD]'
      } shadow-card text-[#321813] ${className}`}
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3 mb-3.5 relative z-10 flex-wrap">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <div className="w-7 h-7 rounded-lg bg-[#F3ECE9] border border-[#D4CDBD] flex items-center justify-center text-[#82434A] shrink-0">
            <Sparkles className="w-4 h-4" />
          </div>
          <h4 className="text-sm font-bold font-display tracking-tight text-[#321813] truncate">
            {title}
          </h4>
        </div>
        {isFailed ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-rose-500/15 text-rose-700 border border-rose-300 shrink-0">
            <AlertTriangle className="w-3 h-3" /> Failed
          </span>
        ) : isApplied ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#87947A]/20 text-[#87947A] border border-[#87947A]/30 shrink-0">
            <Check className="w-3 h-3" /> Applied
          </span>
        ) : requiresConfirmation ? (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#C98A5B]/20 text-[#C98A5B] border border-[#C98A5B]/30 shrink-0">
            <AlertTriangle className="w-3 h-3" /> Requires Confirmation
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#F3ECE9] text-[#82434A] border border-[#D4CDBD] shrink-0">
            <ShieldCheck className="w-3 h-3" /> Smart Proposal
          </span>
        )}
      </div>

      {/* Diff / Details Grid */}
      <div className="space-y-2.5 text-xs sm:text-sm relative z-10 mb-4">
        {/* What Changed */}
        <div className="p-2.5 rounded-lg bg-[#E9E5D6] border border-[#D4CDBD]">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#82434A] mb-1 flex items-center gap-1">
            <ArrowRight className="w-3 h-3" /> What Changed
          </div>
          {typeof whatChanged === 'string' ? (
            <p className="text-[#321813] font-medium leading-relaxed">{whatChanged}</p>
          ) : (
            <ul className="space-y-1">
              {whatChanged.map((item, idx) => (
                <li key={idx} className="text-[#321813] flex items-start gap-1.5">
                  <span className="text-[#82434A] font-bold">•</span>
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
        <div className="p-2.5 rounded-lg bg-[#E9E5D6] border border-[#D4CDBD]">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#75685D] mb-1 flex items-center gap-1">
            <Clock className="w-3 h-3" /> Why It Changed
          </div>
          <p className="text-[#75685D] leading-relaxed">{whyItChanged}</p>
        </div>

        {/* What will be affected */}
        <div className="p-2.5 rounded-lg bg-[#E9E5D6] border border-[#D4CDBD]">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[#C98A5B] mb-1 flex items-center gap-1">
            <AlertTriangle className="w-3 h-3" /> What Is Affected
          </div>
          <p className="text-[#75685D] leading-relaxed">{whatIsAffected}</p>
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
