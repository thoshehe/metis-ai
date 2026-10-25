import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AppLayout } from '../components/layout/AppLayout';
import { Header } from '../components/layout/Header';
import { AIActionCard } from '../components/ui/AIActionCard';
import { GlassSelect } from '../components/ui/GlassSelect';
import { CreateTaskModal } from '../components/modals/CreateTaskModal';
import { CreateGoalModal } from '../components/modals/CreateGoalModal';
import { ActionProposalModal } from '../components/modals/ActionProposalModal';
import { useGoals } from '../hooks/useGoals';
import { useTasks } from '../hooks/useTasks';
import { useCourses } from '../hooks/useCourses';
import { useAssistant } from '../hooks/useAssistant';
import { useToast } from '../components/ui/ToastContext';
import { 
  Sparkles, 
  Send, 
  RotateCcw, 
  Plus, 
  Target, 
  CheckSquare2, 
  User as UserIcon,
  Zap,
  ShieldCheck,
  MessageSquarePlus,
  Trash2,
} from 'lucide-react';

const SUGGESTED_PROMPTS = [
  'Plan my week',
  'What are my tasks today?',
  'What should I focus on today?',
  'What are my goals?',
  'What courses am I taking?',
  'Create a 60-minute DBMS revision task for tomorrow',
  'Remember that I prefer 90-minute study sessions',
];

export const AssistantPage: React.FC = () => {
  const { goals } = useGoals();
  const { tasks } = useTasks();
  const { courses } = useCourses();
  const { showToast } = useToast();

  const {
    sessions,
    activeSessionId,
    setSelectedSessionId,
    messages,
    sendMessage,
    isSending,
    streamingStatus,
    streamingMessage,
    streamingActionCard,
    streamingArtifacts,
    pendingProposal,
    setPendingProposal,
    confirmProposal,
    cancelProposal,
    isConfirmingProposal,
    createSession,
    isCreatingSession,
    deleteSession,
    isDeletingSession,
  } = useAssistant();

  const [inputText, setInputText] = useState('');
  const [isTaskModalOpen, setIsTaskModalOpen] = useState(false);
  const [isGoalModalOpen, setIsGoalModalOpen] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement>(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages, isSending, streamingMessage, streamingStatus]);

  const handleSendMessage = async (textToSend?: string) => {
    const text = textToSend || inputText;
    if (!text.trim() || isSending) return;

    if (!textToSend) setInputText('');

    try {
      await sendMessage({ message: text.trim(), sessionId: activeSessionId });
    } catch (err: any) {
      showToast(err.message || 'Failed to send message to Nivi AI', 'error');
    }
  };

  const handleCreateNewSession = async () => {
    try {
      await createSession('New Planning Session');
      showToast('Started new persistent chat session', 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to create session', 'error');
    }
  };

  const handleDeleteSession = async () => {
    if (!activeSessionId) return;
    try {
      await deleteSession(activeSessionId);
      showToast('Session deleted', 'info');
    } catch (err: any) {
      showToast(err.message || 'Failed to delete session', 'error');
    }
  };

  return (
    <AppLayout>
      <Header
        title="Nivi AI"
        subtitle="AI Planning & Productivity Agent"
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: CHAT CANVAS (8 COLS) — Distinctive Espresso-Burgundy AI Workspace */}
        <div className="lg:col-span-8 flex flex-col h-[76vh] rounded-2xl border border-[#4A241E] bg-[#321813] relative overflow-hidden text-[#F7F4EB] shadow-md">
          {/* Chat Canvas Header */}
          <div className="p-3.5 sm:p-4 border-b border-[#4A241E] bg-[#29130F] flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#82434A] text-[#F7F4EB] flex items-center justify-center font-bold shrink-0">
                <Sparkles className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {sessions.length > 0 ? (
                    <GlassSelect
                      value={activeSessionId || ''}
                      onChange={setSelectedSessionId}
                      className="max-w-[200px] sm:max-w-[280px]"
                      triggerClassName="py-1 px-2.5 text-xs sm:text-sm font-semibold font-display bg-[#3D1C15] border-[#58322A] text-[#F7F4EB]"
                      placeholder="Select session..."
                      options={sessions.map((s) => ({
                        value: s.id,
                        label: s.title,
                      }))}
                    />
                  ) : (
                    <span className="font-semibold text-[#F7F4EB] text-sm sm:text-base font-display">
                      Nivi AI Session
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-[#C9B5A0]">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#87947A] animate-pulse" />
                  <span>Planning engine synced</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleCreateNewSession}
                disabled={isCreatingSession}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-[#3D1C15] border border-[#58322A] text-[#F7F4EB] hover:bg-[#82434A] text-xs font-medium transition-colors cursor-pointer whitespace-nowrap"
              >
                <MessageSquarePlus className="w-3.5 h-3.5" />
                <span>New Session</span>
              </button>

              {sessions.length > 1 && (
                <button
                  type="button"
                  onClick={handleDeleteSession}
                  disabled={isDeletingSession}
                  className="p-1.5 rounded-lg border border-[#58322A] bg-[#3D1C15] hover:bg-[#82434A]/20 hover:border-[#82434A] text-[#C9B5A0] hover:text-[#B87B83] transition-all cursor-pointer shrink-0 flex items-center justify-center"
                  title="Delete current session"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          </div>

          {/* Messages Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-4">
            {messages.length === 0 && (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[#C9B5A0]">
                <div className="w-12 h-12 rounded-2xl bg-[#3D1C15] text-[#B87B83] border border-[#58322A] flex items-center justify-center mb-3">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-base text-[#F7F4EB] font-display mb-1">
                  How can Nivi AI help you plan today?
                </h3>
                <p className="text-xs max-w-sm text-[#C9B5A0] mb-4">
                  Ask Nivi AI to plan your week, organize study tasks for your courses, or adapt to calendar changes.
                </p>
              </div>
            )}

            {messages.map((msg) => {
              const isUser = msg.sender === 'user';
              const timeDisplay = msg.timestamp || (msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '');

              return (
                <div
                  key={msg.id}
                  className={`flex items-start gap-3 ${isUser ? 'flex-row-reverse' : 'flex-row'}`}
                >
                  {/* Avatar */}
                  <div
                    className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
                      isUser
                        ? 'bg-[#3D1C15] border border-[#58322A] text-[#F7F4EB]'
                        : 'bg-[#82434A] text-[#F7F4EB] border border-[#A3636B]'
                    }`}
                    title={isUser ? 'You' : 'Nivi AI'}
                  >
                    {isUser ? <UserIcon className="w-4 h-4" /> : <Sparkles className="w-4 h-4" />}
                  </div>

                  {/* Message Bubble */}
                  <div className="space-y-3 max-w-[90%] sm:max-w-[82%]">
                    <div
                      className={`p-4 rounded-3xl text-sm leading-relaxed ${
                        isUser
                          ? 'bg-[#3D1C15] border border-[#58322A] text-[#F7F4EB] rounded-tr-none shadow-xs'
                          : 'bg-[#24110E] border border-[#4A241E] text-[#F7F4EB] rounded-tl-none shadow-xs'
                      }`}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                      ) : (
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            table: ({ ...props }) => (
                              <div className="overflow-x-auto my-3 rounded-2xl border border-[#4A241E] bg-[#1A0B09] shadow-xs">
                                <table className="min-w-full text-xs sm:text-sm text-left divide-y divide-[#4A241E]" {...props} />
                              </div>
                            ),
                            thead: ({ ...props }) => (
                              <thead className="bg-[#2E1410] text-[#F7F4EB] font-bold uppercase tracking-wider text-[11px]" {...props} />
                            ),
                            th: ({ ...props }) => (
                              <th className="px-3.5 py-2.5 font-bold border-b border-[#4A241E]" {...props} />
                            ),
                            td: ({ ...props }) => (
                              <td className="px-3.5 py-2.5 whitespace-nowrap text-[#E9E5D6] border-b border-[#3D1C15]" {...props} />
                            ),
                            p: ({ ...props }) => <p className="mb-2.5 last:mb-0 leading-relaxed text-[#E9E5D6]" {...props} />,
                            ul: ({ ...props }) => <ul className="list-disc list-inside space-y-1 my-2 text-[#E9E5D6]" {...props} />,
                            ol: ({ ...props }) => <ol className="list-decimal list-inside space-y-1 my-2 text-[#E9E5D6]" {...props} />,
                            li: ({ ...props }) => <li className="leading-relaxed" {...props} />,
                            h1: ({ ...props }) => <h1 className="text-base sm:text-lg font-bold font-display text-[#F7F4EB] mt-3 mb-1.5" {...props} />,
                            h2: ({ ...props }) => <h2 className="text-sm sm:text-base font-bold font-display text-[#F7F4EB] mt-3 mb-1.5" {...props} />,
                            h3: ({ ...props }) => <h3 className="text-xs sm:text-sm font-bold font-display text-[#F7F4EB] mt-2 mb-1" {...props} />,
                            code: ({ inline, ...props }: any) =>
                              inline ? (
                                <code className="bg-[#3D1C15] px-1.5 py-0.5 rounded text-xs text-[#B87B83] font-mono font-medium" {...props} />
                              ) : (
                                <pre className="p-3 my-2 rounded-xl bg-[#1A0B09] border border-[#4A241E] overflow-x-auto text-xs font-mono text-[#E9E5D6]">
                                  <code {...props} />
                                </pre>
                              ),
                          }}
                        >
                          {msg.text}
                        </ReactMarkdown>
                      )}

                      {timeDisplay && (
                        <div
                          className={`text-[10px] mt-1.5 font-medium ${
                            isUser ? 'text-[#C9B5A0] text-right' : 'text-[#C9B5A0]'
                          }`}
                        >
                          {timeDisplay}
                        </div>
                      )}
                    </div>

                    {/* Proactive AI Action Card if attached */}
                    {msg.actionCard && (
                      <AIActionCard
                        id={msg.actionCard.id}
                        title={msg.actionCard.title}
                        whatChanged={msg.actionCard.whatChanged}
                        whyItChanged={msg.actionCard.whyItChanged}
                        whatIsAffected={msg.actionCard.whatIsAffected}
                        applied={msg.actionCard.applied}
                        requiresConfirmation={msg.actionCard.requiresConfirmation}
                        confirmationToken={msg.actionCard.confirmationToken}
                        onApply={() => {
                          if (msg.actionCard?.requiresConfirmation && msg.actionCard?.confirmationToken) {
                            setPendingProposal({
                              id: msg.actionCard.proposalId || msg.actionCard.id,
                              proposalId: msg.actionCard.proposalId || msg.actionCard.id,
                              confirmationToken: msg.actionCard.confirmationToken,
                              hasDeletions: msg.actionCard.hasDeletions,
                              actions: (msg.actionCard.actions as any) || [],
                              title: msg.actionCard.title,
                            });
                          } else {
                            showToast('Action verified in workspace', 'success');
                          }
                        }}
                      />
                    )}

                    {/* Structured UI Artifacts if attached */}
                    {msg.artifacts && (msg.artifacts as any[]).length > 0 && (
                      <div className="space-y-2">
                        {(msg.artifacts as any[]).map((artifact: any, aIdx: number) => (
                          <div
                            key={aIdx}
                            className="p-3.5 rounded-2xl bg-[#2E1410] border border-[#4A241E] text-xs text-[#F7F4EB] space-y-1.5 shadow-sm"
                          >
                            <div className="flex items-center justify-between font-bold text-[#B87B83]">
                              <span className="flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-[#82434A]" />
                                {artifact.title || 'Planner Artifact'}
                              </span>
                              {artifact.blocksCount !== undefined && (
                                <span className="px-2 py-0.5 rounded-full bg-[#82434A] text-[#F7F4EB] text-[10px]">
                                  {artifact.blocksCount} blocks scheduled
                                </span>
                              )}
                            </div>
                            {artifact.summary && (
                              <p className="text-[#E9E5D6] leading-relaxed">{artifact.summary}</p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Live Streaming Assistant Bubble */}
            {isSending && (
              <div className="flex items-start gap-3">
                <div className="w-8 h-8 rounded-xl bg-[#82434A] text-[#F7F4EB] border border-[#A3636B] flex items-center justify-center text-xs font-bold shrink-0">
                  <Sparkles className="w-4 h-4 animate-spin text-[#F7F4EB]" />
                </div>

                <div className="space-y-3 max-w-[90%] sm:max-w-[82%]">
                  {/* Real-time Status Pill */}
                  {streamingStatus && (
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#3D1C15] border border-[#82434A] text-xs text-[#B87B83] font-medium shadow-xs animate-fadeIn">
                      <span className="w-2 h-2 rounded-full bg-[#82434A] animate-ping" />
                      <span>{streamingStatus}</span>
                    </div>
                  )}

                  {/* Streaming Text Card */}
                  {streamingMessage ? (
                    <div className="p-4 rounded-3xl text-sm leading-relaxed bg-[#24110E] border border-[#4A241E] text-[#F7F4EB] rounded-tl-none shadow-md">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          table: ({ ...props }) => (
                            <div className="overflow-x-auto my-3 rounded-2xl border border-[#4A241E] bg-[#1A0B09] shadow-xs">
                              <table className="min-w-full text-xs sm:text-sm text-left divide-y divide-[#4A241E]" {...props} />
                            </div>
                          ),
                          thead: ({ ...props }) => (
                            <thead className="bg-[#2E1410] text-[#F7F4EB] font-bold uppercase tracking-wider text-[11px]" {...props} />
                          ),
                          th: ({ ...props }) => (
                            <th className="px-3.5 py-2.5 font-bold border-b border-[#4A241E]" {...props} />
                          ),
                          td: ({ ...props }) => (
                            <td className="px-3.5 py-2.5 whitespace-nowrap text-[#E9E5D6] border-b border-[#3D1C15]" {...props} />
                          ),
                          p: ({ ...props }) => <p className="mb-2.5 last:mb-0 leading-relaxed text-[#E9E5D6]" {...props} />,
                          ul: ({ ...props }) => <ul className="list-disc list-inside space-y-1 my-2 text-[#E9E5D6]" {...props} />,
                          ol: ({ ...props }) => <ol className="list-decimal list-inside space-y-1 my-2 text-[#E9E5D6]" {...props} />,
                          li: ({ ...props }) => <li className="leading-relaxed" {...props} />,
                          code: ({ inline, ...props }: any) =>
                            inline ? (
                              <code className="bg-[#3D1C15] px-1.5 py-0.5 rounded text-xs text-[#B87B83] font-mono font-medium" {...props} />
                            ) : (
                              <pre className="p-3 my-2 rounded-xl bg-[#1A0B09] border border-[#4A241E] overflow-x-auto text-xs font-mono text-[#E9E5D6]">
                                <code {...props} />
                              </pre>
                            ),
                        }}
                      >
                        {streamingMessage}
                      </ReactMarkdown>
                      <span className="inline-block w-1.5 h-4 bg-[#82434A] ml-1 animate-pulse align-middle rounded-xs" />
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-[#24110E] border border-[#4A241E] text-xs text-[#C9B5A0] flex items-center gap-2.5 shadow-xs">
                      <span className="w-2 h-2 rounded-full bg-[#82434A] animate-bounce" />
                      <span className="w-2 h-2 rounded-full bg-[#82434A] animate-bounce [animation-delay:0.2s]" />
                      <span className="w-2 h-2 rounded-full bg-[#82434A] animate-bounce [animation-delay:0.4s]" />
                      <span className="font-medium text-[#C9B5A0]">Generating response...</span>
                    </div>
                  )}

                  {/* Streaming Action Card if emitted early */}
                  {streamingActionCard && (
                    <AIActionCard
                      id={streamingActionCard.id}
                      title={streamingActionCard.title}
                      whatChanged={streamingActionCard.whatChanged}
                      whyItChanged={streamingActionCard.whyItChanged}
                      whatIsAffected={streamingActionCard.whatIsAffected}
                      applied={streamingActionCard.applied}
                      requiresConfirmation={streamingActionCard.requiresConfirmation}
                      confirmationToken={streamingActionCard.confirmationToken}
                      onApply={() => {
                        if (streamingActionCard?.requiresConfirmation && streamingActionCard?.confirmationToken) {
                          setPendingProposal({
                            id: streamingActionCard.proposalId || streamingActionCard.id,
                            proposalId: streamingActionCard.proposalId || streamingActionCard.id,
                            confirmationToken: streamingActionCard.confirmationToken,
                            hasDeletions: streamingActionCard.hasDeletions,
                            actions: (streamingActionCard.actions as any) || [],
                            title: streamingActionCard.title,
                          });
                        } else {
                          showToast('Action verified in workspace', 'success');
                        }
                      }}
                    />
                  )}

                  {/* Streaming Artifacts if emitted early */}
                  {streamingArtifacts.length > 0 && (
                    <div className="space-y-2">
                      {streamingArtifacts.map((artifact: any, aIdx: number) => (
                        <div
                          key={aIdx}
                          className="p-3.5 rounded-2xl bg-[#2E1410] border border-[#4A241E] text-xs text-[#F7F4EB] space-y-1.5 shadow-sm"
                        >
                          <div className="flex items-center justify-between font-bold text-[#B87B83]">
                            <span className="flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5 text-[#82434A]" />
                              {artifact.title || 'Planner Artifact'}
                            </span>
                            {artifact.blocksCount !== undefined && (
                              <span className="px-2 py-0.5 rounded-full bg-[#82434A] text-[#F7F4EB] text-[10px]">
                                {artifact.blocksCount} blocks scheduled
                              </span>
                            )}
                          </div>
                          {artifact.summary && (
                            <p className="text-[#E9E5D6] leading-relaxed">{artifact.summary}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
            <div ref={messagesEndRef} />
          </div>

          {/* Starter Prompt Pills Bar */}
          <div className="px-4 py-2 bg-[#29130F] border-t border-[#4A241E] flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#C9B5A0] shrink-0">
              Suggestions:
            </span>
            {SUGGESTED_PROMPTS.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(prompt)}
                disabled={isSending}
                className="px-3 py-1 rounded-xl bg-[#3D1C15] hover:bg-[#82434A] border border-[#58322A] text-xs font-semibold text-[#E9E5D6] hover:text-[#F7F4EB] transition-all shrink-0 cursor-pointer shadow-xs disabled:opacity-50 whitespace-nowrap"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Message Input Box */}
          <div className="p-4 bg-[#29130F] border-t border-[#4A241E]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSendMessage();
                  }
                }}
                placeholder="Ask Nivi to adapt your schedule, check tasks, plan your week, or optimize focus blocks..."
                className="flex-1 min-w-0 px-4 py-2.5 rounded-xl bg-[#1A0B09] border border-[#4A241E] text-xs sm:text-sm text-[#F7F4EB] placeholder:text-[#8D7F75] focus:outline-none focus:border-[#82434A]"
              />
              <button
                type="submit"
                disabled={!inputText.trim() || isSending}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#82434A] hover:bg-[#975058] text-[#F7F4EB] font-medium text-xs sm:text-sm transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Send className="w-4 h-4" />
                <span>{isSending ? 'Thinking...' : 'Send'}</span>
              </button>
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN: DYNAMIC CONTEXT & QUICK ACTIONS (4 COLS) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Live Planning Context Card */}
          <div className="rounded-2xl border border-[#D4CDBD] bg-[#F7F4EB] p-4 text-[#321813] space-y-3 shadow-xs">
            <div className="flex items-center justify-between pb-2 border-b border-[#D4CDBD]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#82434A]" />
                <h4 className="text-xs font-semibold uppercase tracking-wider text-[#75685D] font-display">
                  Live Planning Context
                </h4>
              </div>
              <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-[#EFF2ED] text-[#87947A] border border-[#C8D1C2]">
                Synced
              </span>
            </div>

            <div className="space-y-1.5 text-xs text-[#75685D]">
              <div className="flex items-center justify-between p-2 rounded-lg bg-[#F2EDE4] border border-[#D4CDBD]">
                <span className="font-medium">Active Courses</span>
                <strong className="text-[#321813] font-semibold">{courses.length} Enrolled</strong>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-[#F2EDE4] border border-[#D4CDBD]">
                <span className="font-medium">Active Goals</span>
                <strong className="text-[#321813] font-semibold">{goals.length} Goals</strong>
              </div>

              <div className="flex items-center justify-between p-2 rounded-lg bg-[#F2EDE4] border border-[#D4CDBD]">
                <span className="font-medium">Pending Tasks</span>
                <strong className="text-[#321813] font-semibold">{tasks.length} Tasks</strong>
              </div>
            </div>
          </div>

          {/* Quick AI Action Triggers */}
          <div className="rounded-2xl border border-[#D4CDBD] bg-[#F7F4EB] p-4 text-[#321813] space-y-3 shadow-xs">
            <div className="flex items-center gap-2 pb-2 border-b border-[#D4CDBD]">
              <Zap className="w-4 h-4 text-[#82434A]" />
              <h4 className="text-xs font-semibold uppercase tracking-wider text-[#75685D] font-display">
                Nivi AI Quick Actions
              </h4>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setIsTaskModalOpen(true)}
                className="w-full p-2.5 rounded-xl bg-[#F2EDE4] hover:bg-[#EAE5D7] border border-[#D4CDBD] flex items-center justify-between text-xs font-medium text-[#321813] transition-all cursor-pointer gap-2"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <CheckSquare2 className="w-4 h-4 text-[#82434A] shrink-0" />
                  <span className="truncate">Create Study Task</span>
                </span>
                <Plus className="w-3.5 h-3.5 text-[#75685D] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setIsGoalModalOpen(true)}
                className="w-full p-2.5 rounded-xl bg-[#F2EDE4] hover:bg-[#EAE5D7] border border-[#D4CDBD] flex items-center justify-between text-xs font-medium text-[#321813] transition-all cursor-pointer gap-2"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Target className="w-4 h-4 text-[#82434A] shrink-0" />
                  <span className="truncate">Create Academic Goal</span>
                </span>
                <Plus className="w-3.5 h-3.5 text-[#75685D] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => handleSendMessage('Plan my week using the deterministic scheduler engine')}
                disabled={isSending}
                className="w-full p-2.5 rounded-xl bg-[#F2EDE4] hover:bg-[#EAE5D7] border border-[#D4CDBD] flex items-center justify-between text-xs font-medium text-[#321813] transition-all cursor-pointer disabled:opacity-50 gap-2"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <RotateCcw className="w-4 h-4 text-[#82434A] shrink-0" />
                  <span className="truncate">Plan My Week</span>
                </span>
                <Sparkles className="w-3.5 h-3.5 text-[#82434A] shrink-0" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <CreateTaskModal
        isOpen={isTaskModalOpen}
        onClose={() => setIsTaskModalOpen(false)}
      />

      <CreateGoalModal
        isOpen={isGoalModalOpen}
        onClose={() => setIsGoalModalOpen(false)}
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
              showToast('Changes confirmed and applied to planner', 'success');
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
