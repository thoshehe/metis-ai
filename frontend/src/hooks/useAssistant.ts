import { useState, useCallback, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '../lib/api';
import { ChatMessage, ChatSession, ChatResponse, ActionProposalData, ProposedActionItem } from '../types';

export function useAssistant() {
  const sending = useRef(false);
  const pendingRequest = useRef<{key:string; id:string} | null>(null);
  const queryClient = useQueryClient();
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const [streamingStatus, setStreamingStatus] = useState<string | null>(null);
  const [streamingMessage, setStreamingMessage] = useState<string>('');
  const [streamingActionCard, setStreamingActionCard] = useState<any>(null);
  const [streamingArtifacts, setStreamingArtifacts] = useState<any[]>([]);
  const [isSending, setIsSending] = useState(false);
  const [pendingProposal, setPendingProposal] = useState<ActionProposalData | null>(null);
  const [isConfirmingProposal, setIsConfirmingProposal] = useState(false);

  // 1. Fetch real user chat sessions from PostgreSQL
  const {
    data: sessions = [],
    isLoading: isLoadingSessions,
    error: sessionsError,
  } = useQuery<ChatSession[]>({
    queryKey: ['assistant', 'sessions'],
    queryFn: () => api.get<ChatSession[]>('/assistant/sessions'),
  });

  const activeSessionId = selectedSessionId || (sessions.length > 0 ? sessions[0].id : null);

  // 2. Fetch active session messages
  const {
    data: activeSession,
    isLoading: isLoadingActiveSession,
  } = useQuery<ChatSession>({
    queryKey: ['assistant', 'session', activeSessionId],
    queryFn: () => api.get<ChatSession>(`/assistant/sessions/${activeSessionId}`),
    enabled: !!activeSessionId,
  });

  const messages = activeSession?.messages || [];

  // 3. Streaming Send Message
  const sendMessage = useCallback(
    async ({ message, sessionId }: { message: string; sessionId?: string | null }) => {
      const targetSessionId = sessionId || activeSessionId;
      const trimmed = message.trim();
      if (!trimmed || sending.current) return;
      sending.current = true;

      setIsSending(true);
      setStreamingStatus('Connecting to Nivi AI...');
      setStreamingMessage('');
      setStreamingActionCard(null);
      setStreamingArtifacts([]);

      const optUserMsg: ChatMessage = {
        id: `msg_opt_${Date.now()}`,
        sessionId: targetSessionId || 'temp',
        sender: 'user',
        text: trimmed,
        createdAt: new Date().toISOString(),
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      // Optimistically append user message to UI
      if (targetSessionId) {
        queryClient.setQueryData<ChatSession>(['assistant', 'session', targetSessionId], (old) => {
          if (!old) return old;
          return {
            ...old,
            messages: [...(old.messages || []), optUserMsg],
          };
        });
      }

      const key = JSON.stringify([targetSessionId,trimmed]);
      const requestId = pendingRequest.current?.key === key ? pendingRequest.current.id : crypto.randomUUID();
      pendingRequest.current = {key,id:requestId};
      try {
        await api.stream(
          '/assistant/chat/stream',
          { requestId, message: trimmed, sessionId: targetSessionId || undefined },
          {
            onStatus: (status) => setStreamingStatus(status),
            onToken: (token) => setStreamingMessage((prev) => prev + token),
            onActionCard: (card) => {
              setStreamingActionCard(card);
              if (card?.requiresConfirmation && card?.confirmationToken && (card?.proposalId || card?.id)) {
                setPendingProposal({
                  id: card.proposalId || card.id,
                  proposalId: card.proposalId || card.id,
                  confirmationToken: card.confirmationToken,
                  hasDeletions: card.hasDeletions,
                  actions: card.actions || [],
                  title: card.title,
                });
              }
            },
            onArtifact: (art) => setStreamingArtifacts((prev) => [...prev, art]),
            onDone: (data: ChatResponse) => {
              pendingRequest.current = null;
              if (!selectedSessionId || selectedSessionId !== data.sessionId) {
                setSelectedSessionId(data.sessionId);
              }

              const card = data.assistantMessage?.actionCard || (data as any).actionCard;
              if (card?.requiresConfirmation && card?.confirmationToken && (card?.proposalId || card?.id)) {
                setPendingProposal({
                  id: card.proposalId || card.id,
                  proposalId: card.proposalId || card.id,
                  confirmationToken: card.confirmationToken,
                  hasDeletions: card.hasDeletions,
                  actions: card.actions || [],
                  title: card.title,
                });
              }

              queryClient.setQueryData<ChatSession>(['assistant', 'session', data.sessionId], (old) => {
                if (!old) {
                  return {
                    id: data.sessionId,
                    userId: '',
                    title: data.userMessage.text.slice(0, 30) || 'Planning Session',
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                    messages: [data.userMessage, data.assistantMessage],
                  };
                }
                const filtered = (old.messages || []).filter((m) => !m.id.startsWith('msg_opt_'));
                return {
                  ...old,
                  messages: [...filtered, data.userMessage, data.assistantMessage],
                };
              });

              // Invalidate queries so updates reflect immediately
              queryClient.invalidateQueries({ queryKey: ['assistant', 'sessions'] });
              queryClient.invalidateQueries({ queryKey: ['tasks'] });
              queryClient.invalidateQueries({ queryKey: ['goals'] });
              queryClient.invalidateQueries({ queryKey: ['schedule'] });
              queryClient.invalidateQueries({ queryKey: ['courses'] });
              queryClient.invalidateQueries({ queryKey: ['reflection'] });
            },
            onError: (err) => {
              throw err;
            },
          }
        );
      } catch (streamErr: any) {
        // Fallback to synchronous POST if SSE fails
        console.warn('[useAssistant] Stream failed, attempting standard POST fallback:', streamErr);
        try {
          const res = await api.post<ChatResponse>('/assistant/chat', {
            requestId,
            message: trimmed,
            sessionId: targetSessionId || undefined,
          });

          pendingRequest.current = null;
          if (!selectedSessionId || selectedSessionId !== res.sessionId) {
            setSelectedSessionId(res.sessionId);
          }

          const card = res.assistantMessage?.actionCard || (res as any).actionCard;
          if (card?.requiresConfirmation && card?.confirmationToken && (card?.proposalId || card?.id)) {
            setPendingProposal({
              id: card.proposalId || card.id,
              proposalId: card.proposalId || card.id,
              confirmationToken: card.confirmationToken,
              hasDeletions: card.hasDeletions,
              actions: card.actions || [],
              title: card.title,
            });
          }

          queryClient.setQueryData<ChatSession>(['assistant', 'session', res.sessionId], (old) => {
            if (!old) {
              return {
                id: res.sessionId,
                userId: '',
                title: res.userMessage.text.slice(0, 30) || 'Planning Session',
                createdAt: new Date().toISOString(),
                updatedAt: new Date().toISOString(),
                messages: [res.userMessage, res.assistantMessage],
              };
            }
            const filtered = (old.messages || []).filter((m) => !m.id.startsWith('msg_opt_'));
            return {
              ...old,
              messages: [...filtered, res.userMessage, res.assistantMessage],
            };
          });

          queryClient.invalidateQueries({ queryKey: ['assistant', 'sessions'] });
          queryClient.invalidateQueries({ queryKey: ['tasks'] });
          queryClient.invalidateQueries({ queryKey: ['goals'] });
          queryClient.invalidateQueries({ queryKey: ['schedule'] });
          queryClient.invalidateQueries({ queryKey: ['courses'] });
          queryClient.invalidateQueries({ queryKey: ['reflection'] });
        } catch (syncErr: any) {
          // Revert optimistic update
          if (targetSessionId) {
            queryClient.invalidateQueries({ queryKey: ['assistant', 'session', targetSessionId] });
          }
          throw syncErr;
        }
      } finally {
        sending.current = false;
        setIsSending(false);
        setStreamingStatus(null);
        setStreamingMessage('');
        setStreamingActionCard(null);
        setStreamingArtifacts([]);
      }
    },
    [activeSessionId, isSending, queryClient, selectedSessionId]
  );

  // 4. Confirm Proposal
  const confirmProposal = useCallback(
    async (proposalId: string, confirmationToken: string) => {
      setIsConfirmingProposal(true);
      setStreamingStatus('Confirming and applying changes to workspace...');
      try {
        const res = await api.post<{
          proposal: any;
          results: any[];
          summary: string;
          alreadyExecuted?: boolean;
        }>(`/assistant/proposals/${proposalId}/confirm`, {
          confirmationToken,
        });

        setPendingProposal(null);

        // Append assistant confirmation result message into chat history
        const targetSessionId = activeSessionId;
        const confirmNoticeMsg: ChatMessage = {
          id: `msg_cft_${Date.now()}`,
          sessionId: targetSessionId || 'temp',
          sender: 'assistant',
          text: res.summary,
          createdAt: new Date().toISOString(),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        if (targetSessionId) {
          queryClient.setQueryData<ChatSession>(['assistant', 'session', targetSessionId], (old) => {
            if (!old) return old;
            return {
              ...old,
              messages: [...(old.messages || []), confirmNoticeMsg],
            };
          });
        }

        // Invalidate relevant queries so the entire UI updates without refresh
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
        queryClient.invalidateQueries({ queryKey: ['goals'] });
        queryClient.invalidateQueries({ queryKey: ['schedule'] });
        queryClient.invalidateQueries({ queryKey: ['courses'] });
        queryClient.invalidateQueries({ queryKey: ['assistant'] });
        queryClient.invalidateQueries({ queryKey: ['replan'] });
        queryClient.invalidateQueries({ queryKey: ['calendar'] });
        queryClient.invalidateQueries({ queryKey: ['reflection'] });

        return res;
      } finally {
        setIsConfirmingProposal(false);
        setStreamingStatus(null);
      }
    },
    [activeSessionId, queryClient]
  );

  // 5. Cancel Proposal
  const cancelProposal = useCallback(
    async (proposalId: string) => {
      try {
        await api.post(`/assistant/proposals/${proposalId}/cancel`, {});
      } catch (err) {
        console.warn('[useAssistant] Proposal cancel request error:', err);
      } finally {
        setPendingProposal(null);

        // Append cancellation message from assistant into chat
        const targetSessionId = activeSessionId;
        const cancelNoticeMsg: ChatMessage = {
          id: `msg_cnc_${Date.now()}`,
          sessionId: targetSessionId || 'temp',
          sender: 'assistant',
          text: "Cancelled. I didn't make any changes.",
          createdAt: new Date().toISOString(),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        };

        if (targetSessionId) {
          queryClient.setQueryData<ChatSession>(['assistant', 'session', targetSessionId], (old) => {
            if (!old) return old;
            return {
              ...old,
              messages: [...(old.messages || []), cancelNoticeMsg],
            };
          });
        }

        queryClient.invalidateQueries({ queryKey: ['assistant'] });
      }
    },
    [activeSessionId, queryClient]
  );

  // 6. Create action proposal directly from UI (e.g. PlannerPage auto-plan or replan)
  const createProposal = useCallback(
    async (actions: any[]) => {
      const res = await api.post<{
        proposal: any;
        confirmationToken: string;
        hasDeletions: boolean;
        actions: ProposedActionItem[];
      }>('/assistant/proposals', {
        actions,
        sessionId: activeSessionId || undefined,
      });

      const newProposal: ActionProposalData = {
        id: res.proposal.id,
        proposalId: res.proposal.id,
        confirmationToken: res.confirmationToken,
        hasDeletions: res.hasDeletions,
        actions: res.actions,
        title: 'Schedule Change Proposal',
      };
      setPendingProposal(newProposal);
      return newProposal;
    },
    [activeSessionId]
  );

  // 6. Create new chat session in PostgreSQL
  const createSessionMutation = useMutation({
    mutationFn: async (title?: string) => {
      return api.post<ChatSession>('/assistant/sessions', {
        title: title || 'New Planning Session',
      });
    },
    onSuccess: (newSession) => {
      setSelectedSessionId(newSession.id);
      queryClient.setQueryData(['assistant', 'session', newSession.id], newSession);
      queryClient.invalidateQueries({ queryKey: ['assistant', 'sessions'] });
    },
  });

  // 7. Delete session
  const deleteSessionMutation = useMutation({
    mutationFn: async (sessionId: string) => {
      return api.delete<{ message: string }>(`/assistant/sessions/${sessionId}`);
    },
    onSuccess: (_, deletedSessionId) => {
      if (selectedSessionId === deletedSessionId) {
        setSelectedSessionId(null);
      }
      queryClient.invalidateQueries({ queryKey: ['assistant', 'sessions'] });
    },
  });

  return {
    sessions,
    isLoadingSessions,
    sessionsError,
    activeSessionId,
    activeSession,
    setSelectedSessionId,
    messages,
    isLoadingMessages: isLoadingActiveSession,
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
    createProposal,
    createSession: createSessionMutation.mutateAsync,
    isCreatingSession: createSessionMutation.isPending,
    deleteSession: deleteSessionMutation.mutateAsync,
    isDeletingSession: deleteSessionMutation.isPending,
  };
}

