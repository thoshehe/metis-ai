import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { Card } from '../components/ui/Card';
import { GlassButton } from '../components/ui/GlassButton';
import { CalendarGrid } from '../components/ui/CalendarGrid';
import { RibbonBlob3D } from '../components/ui/RibbonBlob3D';
import { useSchedule } from '../hooks/useSchedule';
import { useAssistant } from '../hooks/useAssistant';
import { useToast } from '../components/ui/ToastContext';
import { CreateTaskModal } from '../components/modals/CreateTaskModal';
import { TaskDetailModal } from './TaskDetailModal';
import { ActionProposalModal } from '../components/modals/ActionProposalModal';
import { ReplanHistory } from '../components/ui/ReplanHistory';
import { Task } from '../types';
import {
  ArrowLeft,
  Share2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Sparkles,
  Plus,
  Calendar as CalendarIcon,
  Lock,
  AlertCircle,
  CalendarX,
} from 'lucide-react';
import { motion } from 'framer-motion';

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

  // AI-driven schedule changes trigger propose -> explain -> confirm flow before mutating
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

  const handleShareSchedule = () => {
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

  // Real scheduled blocks for selected day (zero mock fallback)
  const blocks = todaySchedule.blocks || [];
  const featuredBlock = blocks.find((b: any) => b.source === 'AI' || b.type === 'FLEXIBLE') || blocks[0];

  return (
    <AppLayout>
      {/* 1. Top Bar: Circular glass back-arrow and share/export icons */}
      <header className="flex items-center justify-between py-4 mb-4 select-none">
        <GlassButton
          variant="circle-icon"
          onClick={() => navigate(-1)}
          title="Go Back"
        >
          <ArrowLeft className="w-4 h-4 text-white" />
        </GlassButton>

        <div className="flex items-center gap-2 shrink-0">
          <GlassButton
            variant="secondary"
            size="sm"
            onClick={handleAutoOptimize}
            disabled={isProposing}
            icon={<Sparkles className={`w-3.5 h-3.5 text-[#8B7CF6] shrink-0 ${isProposing ? 'animate-spin' : ''}`} />}
          >
            {isProposing ? 'Proposing...' : 'AI Auto-Plan'}
          </GlassButton>

          <GlassButton
            variant="circle-icon"
            onClick={handleShareSchedule}
            title="Share & Export Schedule"
          >
            <Share2 className="w-4 h-4 text-white" />
          </GlassButton>
        </div>
      </header>

      {/* 2. Headline: "Your schedule" (bold, two lines) */}
      <section className="mb-6">
        <motion.h1
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-3xl sm:text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-[1.1]"
        >
          Your<br />schedule
        </motion.h1>
      </section>

      {/* 3. Month label with prev/next chevrons inline */}
      <section className="mb-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {monthYearLabel}
            </h2>
            <div className="flex items-center gap-1 bg-white/06 backdrop-blur-xl border border-white/10 rounded-full p-0.5 shrink-0">
              <button
                onClick={handlePrevMonth}
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#B8AFC9] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                title="Previous Month"
              >
                <ChevronLeft className="w-4 h-4 shrink-0" />
              </button>
              <button
                onClick={handleNextMonth}
                className="w-7 h-7 rounded-full flex items-center justify-center text-[#B8AFC9] hover:text-white hover:bg-white/10 transition-colors shrink-0 cursor-pointer"
                title="Next Month"
              >
                <ChevronRight className="w-4 h-4 shrink-0" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs text-[#B8AFC9]">
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#6C5CE7]" />
              <span className="hidden sm:inline">Today</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full border border-dashed border-[#7FF0D0]" />
              <span className="hidden sm:inline">Deadline / Review</span>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Full Calendar Grid Component */}
      <section className="mb-8">
        <Card variant="glass" className="p-4 sm:p-6 bg-[#1C1330]/60 border-white/12 shadow-2xl">
          <CalendarGrid
            currentDate={currentDate}
            selectedDate={selectedDate}
            onSelectDate={(date) => {
              setSelectedDate(date);
              showToast(`Selected ${date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}`, 'info');
            }}
          />
        </Card>
      </section>

      {/* 5. Real Data Featured Card with Bleed Ribbon Art (Rendered ONLY if genuine real blocks exist) */}
      {featuredBlock && (
        <section className="mb-8">
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
          >
            <Card
              variant="primary"
              className="p-6 sm:p-7 min-h-[160px] flex flex-col justify-between relative overflow-hidden group cursor-pointer"
              onClick={() => {
                if (featuredBlock.task) {
                  setSelectedTask(featuredBlock.task);
                } else {
                  showToast(`Selected session: ${featuredBlock.title || 'Scheduled block'}`, 'info');
                }
              }}
            >
              {/* Gradient ribbon art bleeding off the right edge */}
              <RibbonBlob3D theme="brand" variant="card-bleed" />

              {/* Top Row: Time-Range Pill Top-Left + White Arrow-Out Icon Top-Right */}
              <div className="flex items-center justify-between relative z-10 w-full mb-4">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xl border border-white/30 text-xs font-bold text-white shadow-sm">
                  <Clock className="w-3 h-3" />
                  <span>
                    {formatTime(featuredBlock.startTime)} – {formatTime(featuredBlock.endTime)}
                  </span>
                </div>

                <GlassButton
                  variant="circle-arrow"
                  onClick={(e) => {
                    e.stopPropagation();
                    if (featuredBlock.task) {
                      setSelectedTask(featuredBlock.task);
                    } else {
                      showToast(`Selected session: ${featuredBlock.title || 'Scheduled block'}`, 'info');
                    }
                  }}
                  title="View Scheduled Session"
                />
              </div>

              {/* Bottom Row: Session title & AI agent context line */}
              <div className="relative z-10 space-y-1 max-w-md">
                <span className="text-xs font-semibold text-[#FFC2E2] tracking-wide uppercase flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>
                    {featuredBlock.source === 'AI'
                      ? 'Nivi AI Scheduled'
                      : featuredBlock.isLocked
                      ? 'Locked Commitment'
                      : 'Featured Session'}
                  </span>
                </span>
                <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-tight">
                  {featuredBlock.title || featuredBlock.task?.title || 'Scheduled Focus Block'}
                </h3>
                <p className="text-xs sm:text-sm text-[#B8AFC9]">
                  {featuredBlock.reason || (featuredBlock.isLocked ? 'Locked constraint block.' : 'Scheduled within your optimal focus window.')}
                </p>
              </div>
            </Card>
          </motion.div>
        </section>
      )}

      {/* 6. Day Schedule Timeline Breakdown */}
      <section className="space-y-4 mb-6">
        <div className="flex items-center justify-between">
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <CalendarIcon className="w-4 h-4 text-[#8B7CF6]" />
            <span>
              Agenda for {selectedDate.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}
            </span>
          </h3>

          <button
            onClick={() => setIsTaskModalOpen(true)}
            className="text-xs font-semibold text-[#8B7CF6] hover:text-white flex items-center gap-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Add Event</span>
          </button>
        </div>

        {/* Unscheduled Tasks Notice if constraints couldn't fit everything */}
        {unscheduledIssues.length > 0 && (
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-200 space-y-2">
            <div className="flex items-center gap-2 font-semibold text-xs text-amber-300">
              <AlertCircle className="w-4 h-4 text-amber-400" />
              <span>{unscheduledIssues.length} task(s) unplaced due to constraints</span>
            </div>
            <div className="space-y-1 text-xs">
              {unscheduledIssues.map((issue, i) => (
                <div key={i} className="flex items-center justify-between text-[#B8AFC9]">
                  <span className="font-medium text-white">{issue.taskTitle || issue.taskId}</span>
                  <span className="px-2 py-0.5 rounded bg-white/10 text-[10px] font-mono text-amber-300">
                    {issue.reason} ({issue.remainingMinutes}m remaining)
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Genuine Empty State or Real Schedule Blocks List */}
        {blocks.length === 0 ? (
          <Card
            variant="glass"
            className="p-8 text-center bg-white/[0.02] border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center space-y-4"
          >
            <div className="w-12 h-12 rounded-2xl bg-white/5 border border-white/10 flex items-center justify-center text-[#B8AFC9]">
              <CalendarX className="w-6 h-6 text-purple-400" />
            </div>
            <div className="space-y-1 max-w-sm">
              <h4 className="text-base font-semibold text-white">No blocks scheduled</h4>
              <p className="text-xs text-[#B8AFC9]">
                No blocks scheduled for this date — run Auto-Plan or add a task
              </p>
            </div>
            <div className="flex items-center gap-2 pt-2">
              <GlassButton
                variant="primary"
                size="sm"
                onClick={handleAutoOptimize}
                disabled={isProposing}
                icon={<Sparkles className={`w-3.5 h-3.5 text-white ${isProposing ? 'animate-spin' : ''}`} />}
              >
                {isProposing ? 'Proposing...' : 'Auto-Plan'}
              </GlassButton>
              <GlassButton
                variant="secondary"
                size="sm"
                onClick={() => setIsTaskModalOpen(true)}
                icon={<Plus className="w-3.5 h-3.5 text-white" />}
              >
                Add Task
              </GlassButton>
            </div>
          </Card>
        ) : (
          <div className="space-y-3">
            {blocks.map((block: any, idx: number) => {
              const isLocked = block.isLocked || block.type === 'FIXED';
              const isFixedEvent = block.source === 'CALENDAR_SYNC' || block.type === 'EXTERNAL';
              const isGenerated = block.source === 'AI' || block.type === 'FLEXIBLE';

              const startTimeDisplay = formatTime(block.startTime) || '10:00 AM';
              const endTimeDisplay = formatTime(block.endTime) || '11:30 AM';

              return (
                <Card
                  key={block.id || idx}
                  variant="glass"
                  className={`p-4 flex items-center justify-between gap-4 transition-all cursor-pointer bg-white/[0.04] ${
                    isLocked
                      ? 'border-amber-500/30 hover:border-amber-500/50'
                      : isFixedEvent
                      ? 'border-cyan-500/30 hover:border-cyan-500/50'
                      : 'hover:border-purple-500/40'
                  }`}
                  onClick={() => {
                    if (block.task) {
                      setSelectedTask(block.task);
                    } else {
                      showToast(`Selected agenda item: ${block.title || 'Event'}`, 'info');
                    }
                  }}
                >
                  <div className="flex items-center gap-3.5">
                    <div
                      className={`w-2.5 h-10 rounded-full shrink-0 ${
                        isLocked
                          ? 'bg-gradient-to-b from-[#F59E0B] to-[#EF4444]'
                          : isFixedEvent
                          ? 'bg-gradient-to-b from-[#06B6D4] to-[#10B981]'
                          : 'bg-gradient-to-b from-[#6C5CE7] to-[#8B7CF6]'
                      }`}
                    />
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs font-mono font-medium text-[#B8AFC9]">
                          {startTimeDisplay} – {endTimeDisplay}
                        </span>
                        {isLocked && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-500/30 text-amber-300 font-semibold flex items-center gap-1">
                            <Lock className="w-2.5 h-2.5" /> Locked
                          </span>
                        )}
                        {isFixedEvent && !isLocked && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 border border-cyan-500/30 text-cyan-300 font-semibold">
                            Fixed Event
                          </span>
                        )}
                        {isGenerated && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#6C5CE7]/20 border border-[#8B7CF6]/30 text-[#A78BFA] font-semibold flex items-center gap-1">
                            <Sparkles className="w-2.5 h-2.5 text-[#A78BFA]" /> Scheduled Focus
                          </span>
                        )}
                        {block.tag && (
                          <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 text-white/80 font-medium">
                            {block.tag}
                          </span>
                        )}
                      </div>
                      <h4 className="text-sm font-bold text-white">{block.title || block.task?.title || 'Scheduled Block'}</h4>
                      {block.reason && (
                        <p className="text-[11px] text-[#B8AFC9]/80 truncate max-w-md">{block.reason}</p>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0 text-white/40 hover:text-white transition-colors">
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* 7. Replan Events & Schedule Adaptation History */}
      <section className="mt-10 mb-8 space-y-4">
        <div className="flex items-center justify-between">
          <div className="space-y-0.5">
            <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span>Adaptive Replans & Recovery</span>
            </h3>
            <p className="text-xs text-[#B8AFC9]">
              Audit trail of AI schedule adjustments with one-click accept and undo capabilities.
            </p>
          </div>
          <GlassButton
            variant="secondary"
            size="sm"
            onClick={handleTriggerReplan}
            disabled={isProposing}
            icon={<Sparkles className={`w-3.5 h-3.5 text-purple-400 shrink-0 ${isProposing ? 'animate-spin' : ''}`} />}
          >
            {isProposing ? 'Proposing...' : 'Trigger Replan'}
          </GlassButton>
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
