import React, { useState } from 'react';
import { History, Check, Undo2, RefreshCw } from 'lucide-react';
import { useReplanFeed } from '../../hooks/useReplanFeed';
import { ReplanEvent, ReplanTrigger, ReplanUserAction } from '../../types';
import { cn } from '../../lib/utils';

export interface ReplanHistoryProps {
  className?: string;
  maxItems?: number;
}

const TRIGGER_LABELS: Record<ReplanTrigger, string> = {
  MISSED_TASK: 'Missed Task',
  NEW_EVENT: 'New Event',
  SCHEDULE_DRIFT: 'Schedule Drift',
  MANUAL: 'Manual Replan',
  GOAL_CHANGE: 'Goal Change',
};

const ACTION_BADGES: Record<
  ReplanUserAction,
  { label: string; bg: string; text: string; border: string }
> = {
  PENDING: {
    label: 'Pending',
    bg: 'bg-[#F3ECE9]',
    text: 'text-[#82434A]',
    border: 'border-[#D4CDBD]',
  },
  ACCEPTED: {
    label: 'Accepted',
    bg: 'bg-[#87947A]/20',
    text: 'text-[#87947A]',
    border: 'border-[#87947A]/30',
  },
  UNDONE: {
    label: 'Undone',
    bg: 'bg-[#DFD9CC]',
    text: 'text-[#75685D]',
    border: 'border-[#D4CDBD]',
  },
};

export const ReplanHistory: React.FC<ReplanHistoryProps> = ({ className, maxItems }) => {
  const { feed, isLoading, isError, acceptReplan, undoReplan, isPendingAction, refetch } =
    useReplanFeed();
  const [activeItemId, setActiveItemId] = useState<string | null>(null);

  const displayedFeed = maxItems ? feed.slice(0, maxItems) : feed;

  const handleAccept = async (id: string) => {
    setActiveItemId(id);
    try {
      await acceptReplan(id);
    } finally {
      setActiveItemId(null);
    }
  };

  const handleUndo = async (id: string) => {
    setActiveItemId(id);
    try {
      await undoReplan(id);
    } finally {
      setActiveItemId(null);
    }
  };

  const formatTimestamp = (dateString: string) => {
    try {
      const date = new Date(dateString);
      return date.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return dateString;
    }
  };

  return (
    <div
      data-testid="replan-history"
      className={cn(
        'rounded-xl border border-[#D4CDBD] bg-[#F7F4EB] p-4 shadow-card text-[#321813]',
        className
      )}
    >
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#D4CDBD]">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-[#82434A]" />
          <h3 className="text-xs sm:text-sm font-semibold text-[#321813] font-display">Adaptive Replan History</h3>
          <span className="rounded-full bg-[#F3ECE9] px-2 py-0.5 text-[11px] text-[#82434A] font-medium border border-[#D4CDBD]">
            {feed.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isLoading}
          className="rounded-lg p-1 text-[#9E9287] hover:text-[#321813] hover:bg-[#EFEBE0] transition-colors cursor-pointer"
          title="Refresh feed"
          aria-label="Refresh replan feed"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} />
        </button>
      </div>

      {isLoading && (
        <div className="py-8 text-center text-xs text-[#9E9287]">
          Loading replan history...
        </div>
      )}

      {isError && (
        <div className="py-4 text-center text-xs text-[#A8424B]">
          Failed to load replan history.
        </div>
      )}

      {!isLoading && !isError && displayedFeed.length === 0 && (
        <div className="py-6 text-center text-xs text-[#9E9287]">
          No replan events recorded yet.
        </div>
      )}

      {!isLoading && displayedFeed.length > 0 && (
        <div className="space-y-2.5">
          {displayedFeed.map((event: ReplanEvent) => {
            const badge = ACTION_BADGES[event.userAction] || ACTION_BADGES.PENDING;
            const triggerLabel = TRIGGER_LABELS[event.triggeredBy] || event.triggeredBy;
            const isProcessingThis = isPendingAction && activeItemId === event.id;

            return (
              <div
                key={event.id}
                data-testid={`replan-event-${event.id}`}
                className="rounded-lg border border-[#D4CDBD] bg-[#E9E5D6] p-3 transition-colors hover:bg-[#E2DDD0]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs font-semibold text-[#321813]">
                      {triggerLabel}
                    </span>
                    <span
                      data-testid={`replan-status-${event.id}`}
                      className={cn(
                        'inline-flex items-center rounded-md px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider border',
                        badge.bg,
                        badge.text,
                        badge.border
                      )}
                    >
                      {badge.label}
                    </span>
                  </div>
                  <span className="text-[10px] text-[#9E9287] shrink-0">
                    {formatTimestamp(event.createdAt)}
                  </span>
                </div>

                <p className="mt-1 text-xs text-[#75685D] leading-relaxed">
                  {event.reason}
                </p>

                {event.metadata?.explanation && (
                  <p className="mt-1 text-[11px] text-[#9E9287] italic">
                    {String(event.metadata.explanation)}
                  </p>
                )}

                {event.userAction === 'PENDING' && (
                  <div className="mt-2.5 flex items-center justify-end gap-2 pt-2 border-t border-[#D4CDBD]">
                    <button
                      type="button"
                      data-testid={`replan-accept-${event.id}`}
                      onClick={() => handleAccept(event.id)}
                      disabled={isPendingAction}
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors bg-[#87947A]/20 text-[#87947A] hover:bg-[#87947A]/30 border border-[#87947A]/40 cursor-pointer"
                    >
                      <Check className={cn('h-3 w-3', isProcessingThis && 'animate-spin')} />
                      <span>{isProcessingThis ? 'Updating…' : 'Accept'}</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`replan-undo-${event.id}`}
                      onClick={() => handleUndo(event.id)}
                      disabled={isPendingAction}
                      className="inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors bg-[#F3ECE9] text-[#75685D] hover:bg-[#EBE0DC] border border-[#D4CDBD] cursor-pointer"
                    >
                      <Undo2 className="h-3 w-3" />
                      <span>Undo</span>
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
