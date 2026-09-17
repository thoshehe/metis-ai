import React, { useState, useRef, useEffect } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { AppLayout } from '../components/layout/AppLayout';
import { Header } from '../components/layout/Header';
import { Card } from '../components/ui/Card';
import { PillButton } from '../components/ui/PillButton';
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
        {/* LEFT COLUMN: CHAT CANVAS (8 COLS) */}
        <div className="lg:col-span-8 flex flex-col h-[76vh] rounded-3xl glass-panel relative overflow-hidden text-[var(--text-primary)]">
          {/* Chat Canvas Header */}
          <div className="p-4 sm:p-5 border-b border-[var(--border)] bg-[var(--surface-glass)] backdrop-blur-md flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-2xl bg-[var(--accent)] text-[var(--accent-text)] flex items-center justify-center font-bold shadow-accent-sm shrink-0">
                <Sparkles className="w-5 h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  {sessions.length > 0 ? (
                    <GlassSelect
                      value={activeSessionId || ''}
                      onChange={setSelectedSessionId}
                      className="max-w-[200px] sm:max-w-[280px]"
                      triggerClassName="py-1.5 px-3 text-xs sm:text-sm font-bold font-display"
                      placeholder="Select session..."
                      options={sessions.map((s) => ({
                        value: s.id,
                        label: s.title,
                      }))}
                    />
                  ) : (
                    <span className="font-bold text-[var(--text-primary)] text-sm sm:text-base font-display">
                      Nivi AI Session
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)]">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span>Real PostgreSQL Backend Synced</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <PillButton
                variant="outline"
                size="xs"
                onClick={handleCreateNewSession}
                disabled={isCreatingSession}
                icon={<MessageSquarePlus className="w-3.5 h-3.5" />}
                className="whitespace-nowrap shrink-0"
              >
                New Session
              </PillButton>

              {sessions.length > 1 && (
                <button
                  type="button"
                  onClick={handleDeleteSession}
                  disabled={isDeletingSession}
                  className="p-1.5 rounded-xl border border-[var(--border)] hover:bg-rose-500/15 hover:border-rose-500/30 hover:text-rose-400 text-[var(--text-muted)] transition-all cursor-pointer shrink-0 flex items-center justify-center"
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
              <div className="h-full flex flex-col items-center justify-center text-center p-6 text-[var(--text-secondary)]">
                <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center mb-3">
                  <Sparkles className="w-6 h-6" />
                </div>
                <h3 className="font-bold text-base text-[var(--text-primary)] font-display mb-1">
                  How can Nivi AI help you plan today?
                </h3>
                <p className="text-xs max-w-sm text-[var(--text-muted)] mb-4">
                  Ask Nivi AI to plan your week, organize study tasks for your courses, or remember your study preferences.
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
                        ? 'bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)]'
                        : 'bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)]'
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
                          ? 'bg-[var(--surface-elevated)] border border-[var(--border-strong)] text-[var(--text-primary)] rounded-tr-none shadow-sm'
                          : 'bg-[var(--surface-card)] backdrop-blur-xl border border-[var(--border)] text-[var(--text-primary)] rounded-tl-none shadow-sm'
                      }`}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap">{msg.text}</p>
                      ) : (
                        <ReactMarkdown
                          remarkPlugins={[remarkGfm]}
                          components={{
                            table: ({ ...props }) => (
                              <div className="overflow-x-auto my-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 shadow-xs">
                                <table className="min-w-full text-xs sm:text-sm text-left divide-y divide-[var(--border)]" {...props} />
                              </div>
                            ),
                            thead: ({ ...props }) => (
                              <thead className="bg-[var(--surface-card)] text-[var(--text-primary)] font-bold uppercase tracking-wider text-[11px]" {...props} />
                            ),
                            th: ({ ...props }) => (
                              <th className="px-3.5 py-2.5 font-bold border-b border-[var(--border)]" {...props} />
                            ),
                            td: ({ ...props }) => (
                              <td className="px-3.5 py-2.5 whitespace-nowrap text-[var(--text-secondary)] border-b border-[var(--border)]/40" {...props} />
                            ),
                            p: ({ ...props }) => <p className="mb-2.5 last:mb-0 leading-relaxed" {...props} />,
                            ul: ({ ...props }) => <ul className="list-disc list-inside space-y-1 my-2 text-[var(--text-secondary)]" {...props} />,
                            ol: ({ ...props }) => <ol className="list-decimal list-inside space-y-1 my-2 text-[var(--text-secondary)]" {...props} />,
                            li: ({ ...props }) => <li className="leading-relaxed" {...props} />,
                            h1: ({ ...props }) => <h1 className="text-base sm:text-lg font-bold font-display text-[var(--text-primary)] mt-3 mb-1.5" {...props} />,
                            h2: ({ ...props }) => <h2 className="text-sm sm:text-base font-bold font-display text-[var(--text-primary)] mt-3 mb-1.5" {...props} />,
                            h3: ({ ...props }) => <h3 className="text-xs sm:text-sm font-bold font-display text-[var(--text-primary)] mt-2 mb-1" {...props} />,
                            code: ({ inline, ...props }: any) =>
                              inline ? (
                                <code className="bg-[var(--surface-elevated)] px-1.5 py-0.5 rounded text-xs text-[var(--accent)] font-mono font-medium" {...props} />
                              ) : (
                                <pre className="p-3 my-2 rounded-xl bg-[var(--surface-card)] border border-[var(--border)] overflow-x-auto text-xs font-mono text-[var(--text-primary)]">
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
                            isUser ? 'text-[var(--text-muted)] text-right' : 'text-[var(--text-muted)]'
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
                            className="p-3.5 rounded-2xl bg-[var(--surface-elevated)] border border-[var(--border-accent)] text-xs text-[var(--text-primary)] space-y-1.5 shadow-sm"
                          >
                            <div className="flex items-center justify-between font-bold text-[var(--accent)]">
                              <span className="flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5" />
                                {artifact.title || 'Planner Artifact'}
                              </span>
                              {artifact.blocksCount !== undefined && (
                                <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[10px]">
                                  {artifact.blocksCount} blocks scheduled
                                </span>
                              )}
                            </div>
                            {artifact.summary && (
                              <p className="text-[var(--text-secondary)] leading-relaxed">{artifact.summary}</p>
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
                <div className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-accent)] flex items-center justify-center text-xs font-bold shrink-0">
                  <Sparkles className="w-4 h-4 animate-spin text-[var(--accent)]" />
                </div>

                <div className="space-y-3 max-w-[90%] sm:max-w-[82%]">
                  {/* Real-time Status Pill */}
                  {streamingStatus && (
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[var(--surface-elevated)] border border-[var(--border-accent)] text-xs text-[var(--accent)] font-medium shadow-xs animate-fadeIn">
                      <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-ping" />
                      <span>{streamingStatus}</span>
                    </div>
                  )}

                  {/* Streaming Text Card */}
                  {streamingMessage ? (
                    <div className="p-4 rounded-3xl text-sm leading-relaxed bg-[var(--surface-card)] backdrop-blur-xl border border-[var(--border-accent)] text-[var(--text-primary)] rounded-tl-none shadow-md">
                      <ReactMarkdown
                        remarkPlugins={[remarkGfm]}
                        components={{
                          table: ({ ...props }) => (
                            <div className="overflow-x-auto my-3 rounded-2xl border border-[var(--border)] bg-[var(--surface-elevated)]/50 shadow-xs">
                              <table className="min-w-full text-xs sm:text-sm text-left divide-y divide-[var(--border)]" {...props} />
                            </div>
                          ),
                          thead: ({ ...props }) => (
                            <thead className="bg-[var(--surface-card)] text-[var(--text-primary)] font-bold uppercase tracking-wider text-[11px]" {...props} />
                          ),
                          th: ({ ...props }) => (
                            <th className="px-3.5 py-2.5 font-bold border-b border-[var(--border)]" {...props} />
                          ),
                          td: ({ ...props }) => (
                            <td className="px-3.5 py-2.5 whitespace-nowrap text-[var(--text-secondary)] border-b border-[var(--border)]/40" {...props} />
                          ),
                          p: ({ ...props }) => <p className="mb-2.5 last:mb-0 leading-relaxed" {...props} />,
                          ul: ({ ...props }) => <ul className="list-disc list-inside space-y-1 my-2 text-[var(--text-secondary)]" {...props} />,
                          ol: ({ ...props }) => <ol className="list-decimal list-inside space-y-1 my-2 text-[var(--text-secondary)]" {...props} />,
                          li: ({ ...props }) => <li className="leading-relaxed" {...props} />,
                          code: ({ inline, ...props }: any) =>
                            inline ? (
                              <code className="bg-[var(--surface-elevated)] px-1.5 py-0.5 rounded text-xs text-[var(--accent)] font-mono font-medium" {...props} />
                            ) : (
                              <pre className="p-3 my-2 rounded-xl bg-[var(--surface-card)] border border-[var(--border)] overflow-x-auto text-xs font-mono text-[var(--text-primary)]">
                                <code {...props} />
                              </pre>
                            ),
                        }}
                      >
                        {streamingMessage}
                      </ReactMarkdown>
                      <span className="inline-block w-1.5 h-4 bg-[var(--accent)] ml-1 animate-pulse align-middle rounded-xs" />
                    </div>
                  ) : (
                    <div className="p-3.5 rounded-2xl bg-[var(--surface-card)] border border-[var(--border)] text-xs text-[var(--text-secondary)] flex items-center gap-2.5 shadow-xs">
                      <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-bounce" />
                      <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-bounce [animation-delay:0.2s]" />
                      <span className="w-2 h-2 rounded-full bg-[var(--accent)] animate-bounce [animation-delay:0.4s]" />
                      <span className="font-medium text-[var(--text-muted)]">Generating response...</span>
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
                          className="p-3.5 rounded-2xl bg-[var(--surface-elevated)] border border-[var(--border-accent)] text-xs text-[var(--text-primary)] space-y-1.5 shadow-sm"
                        >
                          <div className="flex items-center justify-between font-bold text-[var(--accent)]">
                            <span className="flex items-center gap-1.5">
                              <Sparkles className="w-3.5 h-3.5" />
                              {artifact.title || 'Planner Artifact'}
                            </span>
                            {artifact.blocksCount !== undefined && (
                              <span className="px-2 py-0.5 rounded-full bg-[var(--accent-soft)] text-[10px]">
                                {artifact.blocksCount} blocks scheduled
                              </span>
                            )}
                          </div>
                          {artifact.summary && (
                            <p className="text-[var(--text-secondary)] leading-relaxed">{artifact.summary}</p>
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
          <div className="px-4 py-2 bg-[var(--surface-glass)] border-t border-[var(--border)] flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--text-muted)] shrink-0">
              Suggestions:
            </span>
            {SUGGESTED_PROMPTS.map((prompt, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => handleSendMessage(prompt)}
                disabled={isSending}
                className="px-3 py-1 rounded-xl bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border)] text-xs font-semibold text-[var(--text-secondary)] hover:text-[var(--accent)] hover:border-[var(--border-accent)] transition-all shrink-0 cursor-pointer shadow-xs disabled:opacity-50 whitespace-nowrap"
              >
                {prompt}
              </button>
            ))}
          </div>

          {/* Message Input Box */}
          <div className="p-4 bg-[var(--surface-glass)] backdrop-blur-xl border-t border-[var(--border)]">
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
                placeholder="Ask Nivi AI to plan your week, check tasks, create tasks, or adapt your schedule..."
                className="flex-1 min-w-0 px-4 py-3 rounded-2xl glass-input text-xs sm:text-sm text-white font-medium"
              />
              <PillButton
                type="submit"
                variant="primary"
                size="md"
                disabled={!inputText.trim() || isSending}
                icon={<Send className="w-4 h-4" />}
                className="whitespace-nowrap shrink-0"
              >
                {isSending ? 'Thinking...' : 'Send'}
              </PillButton>
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN: DYNAMIC CONTEXT & QUICK ACTIONS (4 COLS) */}
        <div className="lg:col-span-4 space-y-5">
          {/* Live Planning Context Card */}
          <Card variant="glass" className="space-y-3.5">
            <div className="flex items-center justify-between pb-2 border-b border-[var(--border)]">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[var(--accent)]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                  Live Planning Context
                </h4>
              </div>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                PostgreSQL
              </span>
            </div>

            <div className="space-y-2 text-xs text-[var(--text-secondary)]">
              <div className="flex items-center justify-between p-2 rounded-xl bg-[var(--surface-card)] border border-[var(--border)]">
                <span className="font-medium">Active Courses</span>
                <strong className="text-[var(--text-primary)] font-bold">{courses.length} Enrolled</strong>
              </div>

              <div className="flex items-center justify-between p-2 rounded-xl bg-[var(--surface-card)] border border-[var(--border)]">
                <span className="font-medium">Active Goals</span>
                <strong className="text-[var(--text-primary)] font-bold">{goals.length} Goals</strong>
              </div>

              <div className="flex items-center justify-between p-2 rounded-xl bg-[var(--surface-card)] border border-[var(--border)]">
                <span className="font-medium">Pending Tasks</span>
                <strong className="text-[var(--text-primary)] font-bold">{tasks.length} Tasks</strong>
              </div>
            </div>
          </Card>

          {/* Quick AI Action Triggers */}
          <Card variant="glass" className="space-y-3">
            <div className="flex items-center gap-2 pb-2 border-b border-[var(--border)]">
              <Zap className="w-4 h-4 text-[var(--accent)]" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--text-muted)]">
                Nivi AI Quick Actions
              </h4>
            </div>

            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setIsTaskModalOpen(true)}
                className="w-full p-3 rounded-2xl bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--border-accent)] flex items-center justify-between text-xs font-bold text-[var(--text-primary)] transition-all cursor-pointer shadow-xs gap-2"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <CheckSquare2 className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span className="truncate">Create Study Task</span>
                </span>
                <Plus className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => setIsGoalModalOpen(true)}
                className="w-full p-3 rounded-2xl bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--border-accent)] flex items-center justify-between text-xs font-bold text-[var(--text-primary)] transition-all cursor-pointer shadow-xs gap-2"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <Target className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span className="truncate">Create Academic Goal</span>
                </span>
                <Plus className="w-3.5 h-3.5 text-[var(--text-muted)] shrink-0" />
              </button>

              <button
                type="button"
                onClick={() => handleSendMessage('Plan my week using the deterministic scheduler engine')}
                disabled={isSending}
                className="w-full p-3 rounded-2xl bg-[var(--surface-card)] hover:bg-[var(--surface-elevated)] border border-[var(--border)] hover:border-[var(--border-accent)] flex items-center justify-between text-xs font-bold text-[var(--text-primary)] transition-all cursor-pointer shadow-xs disabled:opacity-50 gap-2"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <RotateCcw className="w-4 h-4 text-[var(--accent)] shrink-0" />
                  <span className="truncate">Plan My Week</span>
                </span>
                <Sparkles className="w-3.5 h-3.5 text-[var(--accent)] shrink-0" />
              </button>
            </div>
          </Card>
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
