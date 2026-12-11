import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { CalendarGrid } from '../components/ui/CalendarGrid';
import { useSchedule } from '../hooks/useSchedule';
import { useAssistant } from '../hooks/useAssistant';
import { useToast } from '../components/ui/ToastContext';
import { CreateTaskModal } from '../components/modals/CreateTaskModal';
import { TaskDetailModal } from './TaskDetailModal';
import { ActionProposalModal } from '../components/modals/ActionProposalModal';
import { ReplanHistory } from '../components/ui/ReplanHistory';
import { Task } from '../types';
import { cn } from '../lib/utils';
import {
  ArrowLeft,
  Share2,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  Plus,
  Calendar as CalendarIcon,
  Lock,
  AlertCircle,
  CalendarX,
  History,
} from 'lucide-react';

export const PlannerPage: React.FC = () => {
  const navigate = useNavigate();
  const { todaySchedule } = useSchedule();
  const {
    pendingProposal,
    confirmProposal,
    cancelProposal,
    isConfirmingProposal,
    createProposal,
  } = useAssistant();
  const { showToast } = useToast();

  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isProposing, setIsProposing] = useState(false);
  const [unscheduledIssues] = useState<any[]>([]);

  // Month navigation
  const handlePrevMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() - 1, 1));
  };

  const handleNextMonth = () => {
    setCurrentDate(new Date(currentDate.getFullYear(), currentDate.getMonth() + 1, 1));
  };

  const monthYearLabel = currentDate.toLocaleDateString(undefined, {
    month: 'long',
    year: 'numeric',
  });

  const handleAutoOptimize = async () => {
    try {
      setIsProposing(true);
      await createProposal([
        {
          type: 'GENERATE_SCHEDULE',
          data: {
            days: 7,
            startDate: selectedDate.toISOString(),
            bufferMinutes: 10,
          },
        },
      ]);
      showToast('AI proposed schedule generation. Review and confirm changes.', 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to create schedule proposal', 'error');
    } finally {
      setIsProposing(false);
    }
  };

  const handleTriggerReplan = async () => {
    try {
      setIsProposing(true);
      await createProposal([
        {
          type: 'REPLAN_SCHEDULE',
          data: {
            reason: 'Manual adaptive replan requested from Planner workspace.',
          },
        },
      ]);
      showToast('AI proposed adaptive replan. Review and confirm changes.', 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to create replan proposal', 'error');
    } finally {
      setIsProposing(false);
    }
  };

  const handleShareSchedule = async () => {
    try { await navigator.clipboard.writeText(window.location.href); } catch { showToast('Could not copy schedule link.', 'error'); return; }
    showToast('Schedule link copied to clipboard! 📋', 'success');
  };

  const formatTime = (t?: string | null) => {
    if (!t) return '';
    if (t.includes('AM') || t.includes('PM')) return t;
    try {
      return new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return t;
    }
  };

  const blocks = todaySchedule.blocks || [];

  return (
    <AppLayout>
      {/* ── 1. Top Bar ── */}
      <header className="flex items-center justify-between py-3 mb-4 select-none border-b border-[#D4CDBD] pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-8 h-8 rounded-xl border border-[#D4CDBD] bg-[#F7F4EB] text-[#64584D] hover:text-[#321813] hover:bg-[#EAE5D7] flex items-center justify-center transition-colors cursor-pointer"
            title="Go Back"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div>
            <h1 className="text-xl sm:text-2xl font-bold font-display tracking-tight text-[#321813]">
              Planning Workspace
            </h1>
            <p className="text-xs text-[#64584D] mt-0.5">
              Constraint-based adaptive scheduling engine
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleAutoOptimize}
            disabled={isProposing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#82434A] text-[#F7F4EB] font-medium text-xs shadow-xs hover:bg-[#70383F] active:scale-95 transition-all cursor-pointer whitespace-nowrap"
          >
            <Sparkles className={`w-3.5 h-3.5 shrink-0 ${isProposing ? 'animate-spin' : ''}`} />
            <span>{isProposing ? 'Analyzing...' : 'AI Auto-Plan'}</span>
          </button>

          <button
            type="button"
            onClick={handleShareSchedule}
            className="w-8 h-8 rounded-xl border border-[#D4CDBD] bg-[#F7F4EB] text-[#64584D] hover:text-[#321813] hover:bg-[#EAE5D7] flex items-center justify-center transition-colors cursor-pointer"
            title="Export / Share Schedule"
          >
            <Share2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ── 2. Month Calendar Overview ── */}
      <section className="mb-6">
        <div className="rounded-xl border border-[#D4CDBD] bg-[#F7F4EB] p-4 sm:p-5 shadow-xs">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-3">
              <h2 className="text-base sm:text-lg font-bold font-display text-[#321813] tracking-tight">
                {monthYearLabel}
              </h2>
              <div className="flex items-center gap-1 bg-[#EAE5D7] rounded-lg p-0.5 border border-[#D4CDBD]/50">
                <button
                  type="button"
                  onClick={handlePrevMonth}
                  className="w-6 h-6 rounded-md flex items-center justify-center text-[#64584D] hover:text-[#321813] hover:bg-[#F7F4EB] transition-colors cursor-pointer"
                  title="Previous Month"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleNextMonth}
                  className="w-6 h-6 rounded-md flex items-center justify-center text-[#64584D] hover:text-[#321813] hover:bg-[#F7F4EB] transition-colors cursor-pointer"
                  title="Next Month"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="flex items-center gap-3 text-xs text-[#64584D]">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#82434A]" />
                <span className="hidden sm:inline">Today</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#C9B5A0]" />
                <span className="hidden sm:inline">Deadline</span>
              </div>
            </div>
          </div>

          <CalendarGrid
            currentDate={currentDate}
            selectedDate={selectedDate}
            onSelectDate={(date) => {
              setSelectedDate(date);
              showToast(`Selected ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`, 'info');
            }}
          />
        </div>
      </section>

      {/* ── 3. Day Schedule & Planned Activities ── */}
      <section className="space-y-3 mb-8">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-[#82434A]" />
            <h3 className="text-sm sm:text-base font-bold font-display text-[#321813]">
              Schedule for {selectedDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
            </h3>
            <span className="text-xs text-[#64584D]">
              ({blocks.length} {blocks.length === 1 ? 'block' : 'blocks'})
            </span>
          </div>

          <button
            type="button"
            onClick={() => setIsTaskModalOpen(true)}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#82434A] hover:text-[#70383F] transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Event</span>
          </button>
        </div>

        {/* Unscheduled Tasks Notice if constraints couldn't fit everything */}
        {unscheduledIssues.length > 0 && (
          <div className="p-3.5 rounded-xl bg-[#FAF2EB] border border-[#E8D4C0] text-[#B0733E] space-y-2">
            <div className="flex items-center gap-2 font-semibold text-xs">
              <AlertCircle className="w-4 h-4" />
              <span>{unscheduledIssues.length} task(s) unplaced due to constraints</span>
            </div>
            <div className="space-y-1 text-xs">
              {unscheduledIssues.map((issue, i) => (
                <div key={i} className="flex items-center justify-between text-[#64584D]">
                  <span className="font-medium text-[#321813]">{issue.taskTitle || issue.taskId}</span>
                  <span className="px-2 py-0.5 rounded bg-[#F7F4EB] text-[10px] text-[#B0733E] border border-[#E8D4C0]">
                    {issue.reason} ({issue.remainingMinutes}m)
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty State */}
        {blocks.length === 0 ? (
          <div className="p-8 text-center bg-[#F7F4EB] border border-[#D4CDBD] rounded-xl shadow-xs space-y-3">
            <div className="w-10 h-10 rounded-xl bg-[#F3ECE9] text-[#82434A] flex items-center justify-center mx-auto">
              <CalendarX className="w-5 h-5" />
            </div>
            <div className="space-y-1 max-w-sm mx-auto">
              <h4 className="text-sm font-semibold font-display text-[#321813]">No blocks scheduled for this date</h4>
              <p className="text-xs text-[#64584D]">
                Run Auto-Plan to fit tasks around your availability, or add specific commitments manually.
              </p>
            </div>
            <div className="flex items-center justify-center gap-2 pt-2">
              <button
                type="button"
                onClick={handleAutoOptimize}
                disabled={isProposing}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#82434A] text-[#F7F4EB] font-medium text-xs hover:bg-[#70383F] transition-colors cursor-pointer"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Auto-Plan</span>
              </button>
              <button
                type="button"
                onClick={() => setIsTaskModalOpen(true)}
                className="px-3.5 py-1.5 rounded-xl bg-[#F7F4EB] border border-[#D4CDBD] text-[#321813] font-medium text-xs hover:bg-[#EAE5D7] transition-colors cursor-pointer"
              >
                Add Event
              </button>
            </div>
          </div>
        ) : (
          <div className="space-y-2.5">
            {blocks.map((block: any, idx: number) => {
              const isLocked = block.isLocked || block.type === 'FIXED';
              const isFixedEvent = block.source === 'CALENDAR_SYNC' || block.type === 'EXTERNAL';
              const isGenerated = block.source === 'AI' || block.type === 'FLEXIBLE';

              const startTimeDisplay = formatTime(block.startTime) || '10:00 AM';
              const endTimeDisplay = formatTime(block.endTime) || '11:30 AM';

              return (
                <div
                  key={block.id || idx}
                  onClick={() => {
                    if (block.task) {
                      setSelectedTask(block.task);
                    } else {
                      showToast(`Selected session: ${block.title || 'Event'}`, 'info');
                    }
                  }}
                  className={cn(
                    'rounded-xl border p-3.5 bg-[#F7F4EB] transition-all cursor-pointer flex items-center justify-between gap-3 text-left shadow-xs',
                    isLocked
                      ? 'border-l-4 border-l-[#C9B5A0] border-y border-r border-[#D4CDBD] hover:border-[#C9B5A0]'
                      : isFixedEvent
                      ? 'border-l-4 border-l-[#75685D] border-y border-r border-[#D4CDBD] hover:border-[#C9B5A0]'
                      : 'border-l-4 border-l-[#82434A] border-y border-r border-[#D4CDBD] hover:border-[#C9B5A0]'
                  )}
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <div className="shrink-0 w-20 text-right">
                      <span className="text-xs font-semibold tabular-nums text-[#321813] block">
                        {startTimeDisplay}
                      </span>
                      <span className="text-[10px] text-[#64584D] tabular-nums block">
                        {endTimeDisplay}
                      </span>
                    </div>

                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        {isLocked && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#EFECE6] border border-[#D4CDBD] text-[#64584D] font-medium flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5" /> Locked
                          </span>
                        )}
                        {isFixedEvent && !isLocked && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#EFECE6] border border-[#D4CDBD] text-[#64584D] font-medium">
                            External Event
                          </span>
                        )}
                        {isGenerated && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#F3ECE9] border border-[#D4CDBD] text-[#82434A] font-medium flex items-center gap-1">
                            <Sparkles className="w-2.5 h-2.5 text-[#82434A]" /> AI Focus Block
                          </span>
                        )}
                        {block.tag && (
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-[#EAE5D7] border border-[#D4CDBD] text-[#64584D]">
                            {block.tag}
                          </span>
                        )}
                      </div>

                      <h4 className="text-xs sm:text-sm font-bold font-display text-[#321813] truncate">
                        {block.title || block.task?.title || 'Scheduled Block'}
                      </h4>

                      {/* Explanation note: Why it is scheduled where it is */}
                      <p className="text-[11px] text-[#64584D] truncate">
                        {block.reason || (isLocked ? 'Locked commitment constraint.' : 'Scheduled within calibrated peak cognitive window.')}
                      </p>
                    </div>
                  </div>

                  <div className="shrink-0 text-[#64584D] hover:text-[#321813] transition-colors">
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* ── 4. Adaptive Replans & Schedule Recovery ── */}
      <section className="mb-8 space-y-3">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h3 className="text-sm sm:text-base font-bold font-display text-[#321813] flex items-center gap-2">
              <History className="w-4 h-4 text-[#82434A]" />
              <span>Adaptive Replans &amp; Recovery</span>
            </h3>
            <p className="text-xs text-[#64584D]">
              Transparent audit trail of schedule adjustments with one-click accept and undo capabilities.
            </p>
          </div>
          <button
            type="button"
            onClick={handleTriggerReplan}
            disabled={isProposing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#F7F4EB] border border-[#D4CDBD] text-[#321813] font-medium text-xs hover:bg-[#EAE5D7] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Sparkles className={`w-3.5 h-3.5 text-[#82434A] ${isProposing ? 'animate-spin' : ''}`} />
            <span>{isProposing ? 'Proposing...' : 'Trigger Replan'}</span>
          </button>
        </div>

        <ReplanHistory />
      </section>

      {/* Global Modals */}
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

      {/* User-Confirmed CRUD Action Proposal Modal */}
      {pendingProposal && (
        <ActionProposalModal
          isOpen={!!pendingProposal}
          proposalId={pendingProposal.proposalId || pendingProposal.id}
          confirmationToken={pendingProposal.confirmationToken}
          actions={pendingProposal.actions || []}
          hasDeletions={pendingProposal.hasDeletions}
          isConfirming={isConfirmingProposal}
          onConfirm={async (id, token) => {
            try {
              await confirmProposal(id, token);
              showToast('Schedule changes confirmed and applied!', 'success');
            } catch (err: any) {
              showToast(err.message || 'Failed to confirm changes', 'error');
            }
          }}
          onCancel={async (id) => {
            try {
              await cancelProposal(id);
              showToast('Changes cancelled. No changes were made.', 'info');
            } catch (err: any) {
              showToast(err.message || 'Error cancelling changes', 'error');
            }
          }}
        />
      )}
    </AppLayout>
  );
};
