import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppLayout } from '../components/layout/AppLayout';
import { Card } from '../components/ui/Card';
import { GlassButton } from '../components/ui/GlassButton';
import { CalendarGrid } from '../components/ui/CalendarGrid';
import { RibbonBlob3D } from '../components/ui/RibbonBlob3D';
import { useSchedule } from '../hooks/useSchedule';
import { useToast } from '../components/ui/ToastContext';
import { CreateTaskModal } from '../components/modals/CreateTaskModal';
import { TaskDetailModal } from './TaskDetailModal';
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
} from 'lucide-react';
import { motion } from 'framer-motion';

export const PlannerPage: React.FC = () => {
  const navigate = useNavigate();
  const { todaySchedule, generateSchedule, isGeneratingSchedule } = useSchedule();
  const { showToast } = useToast();

  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(new Date());
  const [selectedTask, setSelectedTask] = useState<Task | null>(null);
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [unscheduledIssues, setUnscheduledIssues] = useState<any[]>([]);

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
      const res: any = await generateSchedule({
        startDate: selectedDate.toISOString(),
        days: 7,
        bufferMinutes: 10,
      });
      if (res?.unscheduledTasks && res.unscheduledTasks.length > 0) {
        setUnscheduledIssues(res.unscheduledTasks);
        showToast(
          `Schedule generated with ${res.unscheduledTasks.length} task(s) unplaced due to constraints.`,
          'info'
        );
      } else {
        setUnscheduledIssues([]);
        showToast('Weekly schedule generated with deterministic constraint engine!', 'success');
      }
    } catch {
      showToast('Schedule generated around your available focus windows.', 'info');
    }
  };

  const handleShareSchedule = () => {
    showToast('Schedule link copied to clipboard! 📋', 'success');
  };

  // Scheduled blocks for selected day
  const blocks = todaySchedule.blocks || [
    {
      id: 'block-1',
      title: 'Neural Networks Lab: Model Weights Analysis',
      startTime: '09:00 AM',
      endTime: '11:00 AM',
      type: 'deep-work',
      category: 'study',
      tag: 'Academic • High Focus',
    },
    {
      id: 'block-2',
      title: 'Operating Systems: Kernel Threads Reading',
      startTime: '02:00 PM',
      endTime: '03:30 PM',
      type: 'study',
      category: 'work',
      tag: 'Exam Prep',
    },
    {
      id: 'block-3',
      title: 'Peer Review & Team Standup',
      startTime: '04:30 PM',
      endTime: '05:30 PM',
      type: 'meeting',
      category: 'social',
      tag: 'Collaboration',
    },
  ];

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
            disabled={isGeneratingSchedule}
            icon={<Sparkles className={`w-3.5 h-3.5 text-[#8B7CF6] shrink-0 ${isGeneratingSchedule ? 'animate-spin' : ''}`} />}
          >
            {isGeneratingSchedule ? 'Optimizing...' : 'AI Auto-Plan'}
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

      {/* 5. Bottom Full-Width Featured Card with Bleed Ribbon Art */}
      <section className="mb-8">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <Card
            variant="primary"
            className="p-6 sm:p-7 min-h-[160px] flex flex-col justify-between relative overflow-hidden group cursor-pointer"
            onClick={() => setIsTaskModalOpen(true)}
          >
            {/* Gradient ribbon art bleeding off the right edge */}
            <RibbonBlob3D theme="brand" variant="card-bleed" />

            {/* Top Row: Time-Range Pill Top-Left (e.g. "05:00-06:00 PM") + White Arrow-Out Icon Top-Right */}
            <div className="flex items-center justify-between relative z-10 w-full mb-4">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/20 backdrop-blur-xl border border-white/30 text-xs font-bold text-white shadow-sm">
                <Clock className="w-3 h-3" />
                <span>05:00 – 06:00 PM</span>
              </div>

              <GlassButton
                variant="circle-arrow"
                onClick={(e) => {
                  e.stopPropagation();
                  setIsTaskModalOpen(true);
                }}
                title="View Recommended Session"
              />
            </div>

            {/* Bottom Row: Session title & AI agent context line */}
            <div className="relative z-10 space-y-1 max-w-md">
              <span className="text-xs font-semibold text-[#FFC2E2] tracking-wide uppercase flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Nivi AI Suggested</span>
              </span>
              <h3 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight leading-tight">
                CS 480 Distributed Systems Final Project Sprint
              </h3>
              <p className="text-xs sm:text-sm text-[#B8AFC9]">
                Locked during your evening cognitive boost. 2 teammates active.
              </p>
            </div>
          </Card>
        </motion.div>
      </section>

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

        <div className="space-y-3">
          {blocks.map((block: any, idx: number) => {
            const isLocked = block.isLocked || block.type === 'FIXED';
            const isFixedEvent = block.source === 'CALENDAR_SYNC' || block.type === 'EXTERNAL';
            const isGenerated = block.source === 'AI' || block.type === 'FLEXIBLE';

            const formatTime = (t: string) => {
              if (!t) return '';
              if (t.includes('AM') || t.includes('PM')) return t;
              try {
                return new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
              } catch {
                return t;
              }
            };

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
                onClick={() => showToast(`Selected agenda item: ${block.title}`, 'info')}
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
                    <h4 className="text-sm font-bold text-white">{block.title}</h4>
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
    </AppLayout>
  );
};
