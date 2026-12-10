import { prisma } from '../../core/database/prisma.js';
import { NotFoundError } from '../../core/errors/appError.js';
import { AssistantContextBuilder } from './assistant.context.js';
import { AssistantAgent } from './assistant.agent.js';
import { Logger } from '../../core/logging/logger.js';

export class AssistantService {
  /**
   * Lists all chat sessions for the authenticated user from PostgreSQL.
   */
  public static async listSessions(userId: string) {
    const sessions = await prisma.chatSession.findMany({
      where: { userId },
      include: {
        _count: {
          select: { messages: true },
        },
        messages: {
          orderBy: { createdAt: 'desc' },
          take: 1,
        },
      },
      orderBy: { updatedAt: 'desc' },
    });

    if (sessions.length === 0) {
      // Create an initial session if this is a fresh user
      const initial = await this.createSession(userId, 'Planning Session');
      return [initial];
    }

    return sessions;
  }

  /**
   * Retrieves a chat session and its full message history for the authenticated user.
   */
  public static async getSessionById(userId: string, sessionId: string) {
    const session = await prisma.chatSession.findFirst({
      where: { id: sessionId, userId },
      include: {
        messages: {
          orderBy: { createdAt: 'asc' },
        },
      },
    });

    if (!session && sessionId) throw new NotFoundError('Session not found');
    if (!session) {
      throw new NotFoundError('Chat session not found or access denied');
    }

    // A conversation can contain expired, cancelled, or superseded review cards.
    const proposals = await prisma.actionProposal.findMany({
      where: {userId, sessionId},
      select: {id: true, status: true, expiresAt: true},
    });
    const byId = new Map(proposals.map(proposal => [proposal.id, proposal]));
    for (const message of session.messages) {
      const card = message.actionCard;
      if (!card || typeof card !== 'object' || Array.isArray(card) || !card.requiresConfirmation) continue;
      const proposal = byId.get(String(card.proposalId || card.id));
      if (proposal?.status === 'PENDING' && proposal.expiresAt > new Date()) continue;
      message.actionCard = null;
      if (proposal) message.text = proposal.status === 'PENDING' ? 'This proposal has expired.' :
        `This proposal is ${proposal.status.toLowerCase()}.`;
    }

    return session;
  }

  /**
   * Creates a new chat session in PostgreSQL.
   */
  public static async createSession(userId: string, title?: string) {
    const sessionTitle = title?.trim() || 'New Planning Session';

    const session = await prisma.chatSession.create({
      data: {
        userId,
        title: sessionTitle,
        messages: {
          create: {
            sender: 'assistant',
            text: "Hey! I'm Nivi AI, your AI planning and productivity agent. What are we working on?",
          },
        },
      },
      include: {
        messages: true,
        _count: {
          select: { messages: true },
        },
      },
    });

    return session;
  }

  /**
   * Deletes a chat session owned by the authenticated user.
   */
  public static async deleteSession(userId: string, sessionId: string) {
    const session = await prisma.chatSession.findFirst({
      where: { id: sessionId, userId },
    });

    if (!session && sessionId) throw new NotFoundError('Session not found');
    if (!session) {
      throw new NotFoundError('Chat session not found');
    }

    await prisma.chatSession.delete({
      where: { id: sessionId },
    });

    return {
      message: 'Chat session deleted successfully',
      deletedSessionId: sessionId,
    };
  }

  /**
   * Primary conversational pipeline (Synchronous JSON):
   * 1. Resolve / create user chat session in PostgreSQL
   * 2. Persist user message in PostgreSQL
   * 3. Intent classification & proportional context construction
   * 4. Multi-step agent loop with dynamic tool filtering
   * 5. Persist assistant message with actionCard and artifacts
   * 6. Latency tracking & return standardized response
   */
  public static async chat(userId: string, userMessageText: string, sessionId?: string) {
    const startTime = Date.now();
    const text = userMessageText.trim();

    // 1. Resolve Session
    let session = sessionId
      ? await prisma.chatSession.findFirst({
          where: { id: sessionId, userId },
          include: { messages: { orderBy: { createdAt: 'asc' } } },
        })
      : await prisma.chatSession.findFirst({
          where: { userId },
          orderBy: { updatedAt: 'desc' },
          include: { messages: { orderBy: { createdAt: 'asc' } } },
        });

    if (!session && sessionId) throw new NotFoundError('Session not found');
    if (!session) {
      session = await prisma.chatSession.create({
        data: {
          userId,
          title: text.slice(0, 35) || 'Planning Session',
        },
        include: { messages: true },
      });
    }

    // 2. Persist User Message
    const userMessage = await prisma.chatMessage.create({
      data: {
        sessionId: session.id,
        sender: 'user',
        text,
      },
    });

    // 3. Classify Intent & Assemble Live Context
    const intentStartTime = Date.now();
    const intent = AssistantContextBuilder.classifyIntent(text, session.messages || []);
    const intentDuration = Date.now() - intentStartTime;

    let contextData;
    let systemPrompt: string;
    let history;

    const ctxStartTime = Date.now();
    try {
      contextData = await AssistantContextBuilder.buildContextData(
        userId,
        text,
        intent,
        session.messages || []
      );
      systemPrompt = AssistantContextBuilder.buildSystemPrompt(contextData);
      history = AssistantContextBuilder.formatRecentHistory(session.messages || [], 12);
    } catch (err: any) {
      Logger.error('[AssistantService] Database error while assembling planner context:', err);
      const dbErrorMessage = "I cannot access your tasks or planner data right now because the database is currently unreachable. Your workspace data is safe, but I cannot read or update it until connection is restored.";
      
      const failedMessage = await prisma.chatMessage.create({
        data: {
          sessionId: session.id,
          sender: 'assistant',
          text: dbErrorMessage,
        },
      }).catch(() => null);

      return {
        sessionId: session.id,
        userMessage: {
          id: userMessage.id,
          sessionId: session.id,
          sender: 'user' as const,
          text: userMessage.text,
          createdAt: userMessage.createdAt.toISOString(),
        },
        assistantMessage: {
          id: failedMessage?.id || `msg_${Date.now()}`,
          sessionId: session.id,
          sender: 'assistant' as const,
          text: dbErrorMessage,
          createdAt: new Date().toISOString(),
        },
      };
    }
    const contextDuration = Date.now() - ctxStartTime;

    // 4. Run Multi-step Agent Loop with Intent-Filtered Tools
    const agentStartTime = Date.now();
    const agentOutput = await AssistantAgent.runAgent({
      userId,
      sessionId: session.id,
      userMessage: text,
      history,
      systemPrompt,
      intent,
    });
    const agentDuration = Date.now() - agentStartTime;

    // 5. Persist Assistant Response
    const assistantMessage = await prisma.chatMessage.create({
      data: {
        sessionId: session.id,
        sender: 'assistant',
        text: agentOutput.text,
        actionCard: agentOutput.actionCard || undefined,
        artifacts: agentOutput.artifacts ? (agentOutput.artifacts as any) : undefined,
      },
    });

    // Touch session updatedAt
    await prisma.chatSession.update({
      where: { id: session.id },
      data: { updatedAt: new Date() },
    }).catch((err) => Logger.warn('[AssistantService] Failed to touch session timestamp:', err));

    const totalDuration = Date.now() - startTime;
    Logger.info(
      `[Nivi] Latency Breakdown | Intent: ${intent} (${intentDuration}ms) | Context: ${contextDuration}ms | Agent: ${agentDuration}ms | Total: ${totalDuration}ms`
    );

    return {
      sessionId: session.id,
      userMessage: {
        id: userMessage.id,
        sessionId: session.id,
        sender: 'user' as const,
        text: userMessage.text,
        createdAt: userMessage.createdAt.toISOString(),
      },
      assistantMessage: {
        id: assistantMessage.id,
        sessionId: session.id,
        sender: 'assistant' as const,
        text: assistantMessage.text,
        actionCard: agentOutput.actionCard,
        artifacts: agentOutput.artifacts,
        createdAt: assistantMessage.createdAt.toISOString(),
      },
      actionCard: agentOutput.actionCard,
      artifacts: agentOutput.artifacts,
    };
  }

  /**
   * Primary streaming conversational pipeline (Server-Sent Events):
   * Yields status updates, tokens, action cards, and artifacts in real-time.
   */
  public static async chatStream(
    userId: string,
    userMessageText: string,
    sessionId?: string,
    callbacks?: {
      onStatus?: (status: string) => void;
      onToken?: (token: string) => void;
      onActionCard?: (actionCard: any) => void;
      onArtifact?: (artifact: any) => void;
    }, requestId?: string
  ) {
    const startTime = Date.now();
    const text = userMessageText.trim();

    // 1. Resolve Session
    let session = sessionId
      ? await prisma.chatSession.findFirst({
          where: { id: sessionId, userId },
          include: { messages: { orderBy: { createdAt: 'asc' } } },
        })
      : await prisma.chatSession.findFirst({
          where: { userId },
          orderBy: { updatedAt: 'desc' },
          include: { messages: { orderBy: { createdAt: 'asc' } } },
        });

    if (!session && sessionId) throw new NotFoundError('Session not found');
    if (!session) {
      session = await prisma.chatSession.create({
        data: {
          userId,
          title: text.slice(0, 35) || 'Planning Session',
        },
        include: { messages: true },
      });
    }

    // 2. Persist User Message
    const replyId = requestId && 'reply-' + requestId;
    if (requestId && replyId) {
      const prior = await prisma.chatMessage.findUnique({where:{id:requestId},include:{session:true}});
      if (prior) {
        if (prior.session.userId !== userId || prior.text !== text || (sessionId && prior.sessionId !== sessionId)) throw new Error('Invalid message request');
        const reply = await prisma.chatMessage.findFirst({where:{id:replyId,sessionId:prior.sessionId}});
        if (!reply) throw new Error('Message already received. Refresh this conversation for the result.');
        return {sessionId:prior.sessionId,userMessage:{id:prior.id,text:prior.text},assistantMessage:reply,actionCard:reply.actionCard,artifacts:reply.artifacts};
      }
    }
    const userMessage = await prisma.chatMessage.create({
      data: {
        sessionId: session.id,
        ...(requestId && {id:requestId}),
        sender: 'user',
        text,
      },
    });

    // 3. Classify Intent & Notify Client
    const intent = AssistantContextBuilder.classifyIntent(text, session.messages || []);
    callbacks?.onStatus?.(intent === 'CASUAL_CHAT' ? 'Thinking...' : 'Assembling planner context...');

    let contextData;
    let systemPrompt: string;
    let history;

    try {
      contextData = await AssistantContextBuilder.buildContextData(
        userId,
        text,
        intent,
        session.messages || []
      );
      systemPrompt = AssistantContextBuilder.buildSystemPrompt(contextData);
      history = AssistantContextBuilder.formatRecentHistory(session.messages || [], 12);
    } catch (err: any) {
      Logger.error('[AssistantService] Database error while assembling planner context:', err);
      const dbErrorMessage = "I cannot access your tasks or planner data right now because the database is unreachable. Your workspace data is safe.";

      const failedMessage = await prisma.chatMessage.create({
        data: {
          sessionId: session.id,
          ...(replyId && {id:replyId}),
        sender: 'assistant',
          text: dbErrorMessage,
        },
      }).catch(() => null);

      callbacks?.onToken?.(dbErrorMessage);

      return {
        sessionId: session.id,
        userMessage: {
          id: userMessage.id,
          sessionId: session.id,
          sender: 'user' as const,
          text: userMessage.text,
          createdAt: userMessage.createdAt.toISOString(),
        },
        assistantMessage: {
          id: failedMessage?.id || `msg_${Date.now()}`,
          sessionId: session.id,
          sender: 'assistant' as const,
          text: dbErrorMessage,
          createdAt: new Date().toISOString(),
        },
      };
    }

    // 4. Run Streaming Agent Loop
    const agentOutput = await AssistantAgent.runAgent({
      userId,
      sessionId: session.id,
      userMessage: text,
      history,
      systemPrompt,
      intent,
      onStatus: callbacks?.onStatus,
      onToken: callbacks?.onToken,
      onActionCard: callbacks?.onActionCard,
      onArtifact: callbacks?.onArtifact,
    });

    // 5. Persist Assistant Response
    const assistantMessage = await prisma.chatMessage.create({
      data: {
        sessionId: session.id,
        ...(replyId && {id:replyId}),
        sender: 'assistant',
        text: agentOutput.text,
        actionCard: agentOutput.actionCard || undefined,
        artifacts: agentOutput.artifacts ? (agentOutput.artifacts as any) : undefined,
      },
    });

    // Touch session updatedAt
    await prisma.chatSession.update({
      where: { id: session.id },
      data: { updatedAt: new Date() },
    }).catch((err) => Logger.warn('[AssistantService] Failed to touch session timestamp:', err));

    const totalDuration = Date.now() - startTime;
    Logger.info(
      `[Nivi] Stream Finished | Intent: ${intent} | Steps: ${agentOutput.stepsCount} | Total Duration: ${totalDuration}ms`
    );

    return {
      sessionId: session.id,
      userMessage: {
        id: userMessage.id,
        sessionId: session.id,
        sender: 'user' as const,
        text: userMessage.text,
        createdAt: userMessage.createdAt.toISOString(),
      },
      assistantMessage: {
        id: assistantMessage.id,
        sessionId: session.id,
        sender: 'assistant' as const,
        text: assistantMessage.text,
        actionCard: agentOutput.actionCard,
        artifacts: agentOutput.artifacts,
        createdAt: assistantMessage.createdAt.toISOString(),
      },
      actionCard: agentOutput.actionCard,
      artifacts: agentOutput.artifacts,
    };
  }
}

