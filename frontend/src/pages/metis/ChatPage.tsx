import React, { useState, useRef, useEffect } from 'react';
import { TriangleAlert, ArrowUp } from 'lucide-react';
import { MetisShell } from '../../components/metis/layout/MetisShell';
import { LoadingState } from '../../components/metis/ui/LoadingState';
import { ErrorState } from '../../components/metis/ui/ErrorState';
import { useChatData, ChatActionButton } from '../../data/chat';
import { usePageTitle } from '../../hooks/metis';

export const ChatPage: React.FC = () => {
  usePageTitle('AI Chat');
  const {
    status,
    messages,
    error,
    isManualMode,
    onSendMessage,
    onScheduleAction,
    onReduceScope,
    onReset,
  } = useChatData();

  const [inputText, setInputText] = useState('');
  const logEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll to latest message on additions
  useEffect(() => {
    if (typeof logEndRef.current?.scrollIntoView === 'function') {
      logEndRef.current.scrollIntoView({ behavior: 'smooth' });
    }
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;
    onSendMessage(inputText);
    setInputText('');
  };

  return (
    <MetisShell isChatPage={true}>
      <div className="flex flex-col h-full min-h-[calc(100vh-8rem)]">
        {/* Header */}
        <div className="pb-4">
          <h1 className="text-[28px] leading-[36px] font-semibold text-metis-text font-metis-sans tracking-[-0.01em]">
            AI Chat
          </h1>
          <p className="text-sm text-metis-text-secondary mt-1 font-metis-sans">
            Plan-aware assistant that checks fit and proposes schedule openings.
          </p>
        </div>

        {/* State: Loading */}
        {status === 'loading' && (
          <div className="flex-1 py-8">
            <LoadingState label="Loading conversation..." rows={3} />
          </div>
        )}

        {/* State: Error */}
        {status === 'error' && (
          <div className="flex-1 py-8">
            <ErrorState
              title="Failed to load chat"
              message={error || 'An unexpected error occurred while loading chat history.'}
              onRetry={onReset}
            />
          </div>
        )}

        {/* State: Empty or Success Conversation Log */}
        {(status === 'success' || status === 'empty') && (
          <div
            role="log"
            aria-live="polite"
            className="flex-1 space-y-6 py-4 overflow-y-auto"
          >
            {status === 'empty' && (
              <div className="flex items-center justify-center py-16 text-sm text-metis-text-secondary font-metis-sans">
                No messages yet. Ask whether a task fits this week to get started.
              </div>
            )}

            {messages.map((message) => {
              if (message.sender === 'user') {
                return (
                  <div key={message.id} className="flex justify-end">
                    <div className="max-w-[85%] bg-metis-page border border-metis-border rounded-xl p-4 text-sm text-metis-text font-metis-sans shadow-sm">
                      {message.text}
                    </div>
                  </div>
                );
              }

              // Assistant message
              return (
                <div key={message.id} className="flex justify-start">
                  <div className="w-full bg-metis-white border border-metis-border rounded-xl p-5 space-y-4 shadow-sm">
                    {/* Fallback plain text */}
                    {message.text && (
                      <p className="text-sm text-metis-text font-metis-sans leading-relaxed">
                        {message.text}
                      </p>
                    )}

                    {/* Verdict line */}
                    {message.verdict && (
                      <div className="flex items-center gap-2">
                        {message.verdictType === 'shortfall' ? (
                          <TriangleAlert
                            className="w-4 h-4 text-metis-text stroke-2 shrink-0"
                            aria-hidden="true"
                          />
                        ) : (
                          <span
                            className="w-2.5 h-2.5 rounded-full bg-metis-black shrink-0"
                            aria-hidden="true"
                          />
                        )}
                        <span className="text-base font-semibold text-metis-text font-metis-sans">
                          {message.verdict}
                        </span>
                      </div>
                    )}

                    {/* Calculated Box */}
                    {message.calculated && (
                      <div className="bg-metis-page border border-metis-border-decorative rounded-lg p-3 space-y-2">
                        {message.calculated.rows.map((row) => (
                          <div
                            key={row.label}
                            className="flex items-center justify-between text-xs"
                          >
                            <span className="text-metis-text-secondary font-metis-sans">
                              {row.label}
                            </span>
                            <span className="font-mono font-medium text-metis-text tabular-nums">
                              {row.value}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Slot Sentence */}
                    {message.slotSentence && (
                      <p className="text-sm text-metis-text font-metis-sans leading-relaxed">
                        {message.slotSentence}
                      </p>
                    )}

                    {/* Confirmation message */}
                    {message.confirmation && (
                      <div className="p-3 bg-metis-page rounded-lg border border-metis-border-decorative text-xs font-medium text-metis-text flex items-center gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-metis-black shrink-0" />
                        <span>{message.confirmation}</span>
                      </div>
                    )}

                    {/* Action buttons (hidden in manual mode; shown in suggest/auto mode) */}
                    {message.actions && message.actions.length > 0 && !isManualMode && (
                      <div className="flex flex-wrap items-center gap-3 pt-1">
                        {message.actions.map((btn: ChatActionButton) => {
                          if (btn.type === 'reduce') {
                            return (
                              <button
                                key={btn.id}
                                type="button"
                                onClick={() =>
                                  onReduceScope(message.id, btn.reduceToMinutes!)
                                }
                                className="px-3 py-2 text-xs font-medium text-metis-text border border-metis-border-control rounded-lg metis-focus-ring hover:bg-metis-page transition-colors"
                              >
                                {btn.label}
                              </button>
                            );
                          }

                          return (
                            <button
                              key={btn.id}
                              type="button"
                              onClick={() => onScheduleAction(message.id, btn)}
                              className="px-4 py-2 bg-metis-black text-metis-white text-xs font-medium rounded-lg metis-focus-ring hover:bg-neutral-800 transition-colors"
                            >
                              {btn.label}
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div ref={logEndRef} />
          </div>
        )}

        {/* Pinned Bottom Input Bar */}
        <div className="sticky bottom-0 bg-metis-page pt-3 pb-6 border-t border-metis-border-decorative/40 mt-auto">
          <form onSubmit={handleSubmit} className="relative flex items-center">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Ask a question about your plan..."
              aria-label="Ask a question about your plan"
              disabled={status === 'loading' || status === 'error'}
              className="w-full h-11 pl-4 pr-12 rounded-lg bg-metis-white border border-metis-border-control text-sm text-metis-text placeholder:text-metis-text-secondary metis-focus-ring disabled:opacity-50"
            />
            <button
              type="submit"
              aria-label="Send"
              disabled={!inputText.trim() || status === 'loading' || status === 'error'}
              className="absolute right-1.5 top-1.5 w-8 h-8 rounded-md bg-metis-black text-metis-white flex items-center justify-center metis-focus-ring hover:bg-neutral-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              <ArrowUp className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </MetisShell>
  );
};
