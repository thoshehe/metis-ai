import React, { useState } from 'react';
import { History, Check, Undo2, Calendar, RefreshCw } from 'lucide-react';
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
    bg: 'bg-amber-500/15',
    text: 'text-amber-400',
    border: 'border-amber-500/30',
  },
  ACCEPTED: {
    label: 'Accepted',
    bg: 'bg-emerald-500/15',
    text: 'text-emerald-400',
    border: 'border-emerald-500/30',
  },
  UNDONE: {
    label: 'Undone',
    bg: 'bg-zinc-500/15',
    text: 'text-zinc-400',
    border: 'border-zinc-500/30',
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
        'rounded-xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-md shadow-glass',
        className
      )}
    >
      <div className="flex items-center justify-between pb-3 mb-3 border-b border-white/10">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-purple-400" />
          <h3 className="text-sm font-semibold text-white/90">Replan History</h3>
          <span className="rounded-full bg-white/10 px-2 py-0.5 text-xs text-white/60 font-medium">
            {feed.length}
          </span>
        </div>
        <button
          type="button"
          onClick={() => refetch()}
          disabled={isLoading}
          className="rounded-lg p-1 text-white/40 hover:text-white/80 hover:bg-white/10 transition-colors"
          title="Refresh feed"
          aria-label="Refresh replan feed"
        >
          <RefreshCw className={cn('h-3.5 w-3.5', isLoading && 'animate-spin')} />
        </button>
      </div>

      {isLoading && (
        <div className="py-8 text-center text-xs text-white/50">
          Loading replan history...
        </div>
      )}

      {isError && (
        <div className="py-4 text-center text-xs text-rose-400">
          Failed to load replan history.
        </div>
      )}

      {!isLoading && !isError && displayedFeed.length === 0 && (
        <div className="py-6 text-center text-xs text-white/40">
          No replan events recorded yet.
        </div>
      )}

      {!isLoading && displayedFeed.length > 0 && (
        <div className="space-y-3">
          {displayedFeed.map((event: ReplanEvent) => {
            const badge = ACTION_BADGES[event.userAction] || ACTION_BADGES.PENDING;
            const triggerLabel = TRIGGER_LABELS[event.triggeredBy] || event.triggeredBy;
            const isProcessingThis = isPendingAction && activeItemId === event.id;

            return (
              <div
                key={event.id}
                data-testid={`replan-event-${event.id}`}
                className="rounded-lg border border-white/5 bg-white/[0.02] p-3 transition-colors hover:bg-white/[0.05]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold text-white/90">
                      {triggerLabel}
                    </span>
                    <span
                      data-testid="replan-status"
                      className={cn(
                        'inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider border',
                        badge.bg,
                        badge.text,
                        badge.border
                      )}
                    >
                      {badge.label}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 text-[11px] text-white/40">
                    <Calendar className="h-3 w-3" />
                    <span>{formatTimestamp(event.createdAt)}</span>
                  </div>
                </div>

                <p
                  data-testid="replan-reason"
                  className="mt-1.5 text-xs leading-relaxed text-white/75"
                >
                  {event.reason}
                </p>

                {event.metadata?.explanation && (
                  <p className="mt-1 text-[11px] text-white/50 italic">
                    {String(event.metadata.explanation)}
                  </p>
                )}

                <div className="mt-3 flex items-center justify-end gap-2 pt-2 border-t border-white/5">
                  <button
                    type="button"
                    data-testid={`accept-replan-${event.id}`}
                    onClick={() => handleAccept(event.id)}
                    disabled={isPendingAction || event.userAction === 'ACCEPTED'}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                      event.userAction === 'ACCEPTED'
                        ? 'bg-emerald-500/10 text-emerald-400/50 cursor-not-allowed border border-emerald-500/20'
                        : 'bg-emerald-500/20 text-emerald-300 hover:bg-emerald-500/30 border border-emerald-500/40'
                    )}
                  >
                    <Check className={cn('h-3 w-3', isProcessingThis && 'animate-spin')} />
                    <span>{isProcessingThis ? 'Updating...' : 'Accept'}</span>
                  </button>

                  <button
                    type="button"
                    data-testid={`undo-replan-${event.id}`}
                    onClick={() => handleUndo(event.id)}
                    disabled={isPendingAction || event.userAction === 'UNDONE'}
                    className={cn(
                      'inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium transition-colors',
                      event.userAction === 'UNDONE'
                        ? 'bg-zinc-500/10 text-zinc-400/50 cursor-not-allowed border border-zinc-500/20'
                        : 'bg-zinc-500/20 text-zinc-300 hover:bg-zinc-500/30 border border-zinc-500/40'
                    )}
                  >
                    <Undo2 className="h-3 w-3" />
                    <span>Undo</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
