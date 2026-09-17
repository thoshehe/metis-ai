export interface ProposedActionItem {
  type: string;
  target?: {
    id?: string;
    taskId?: string;
    goalId?: string;
    key?: string;
    title?: string;
  };
  data?: Record<string, any>;
  displaySummary: {
    operation: 'CREATE' | 'UPDATE' | 'DELETE' | 'COMPLETE' | 'SCHEDULE' | 'MEMORY';
    entityType: 'TASK' | 'GOAL' | 'SCHEDULE' | 'MEMORY';
    title: string;
    details?: Record<string, any>;
  };
}

export interface ActionProposalData {
  id: string;
  proposalId?: string;
  userId?: string;
  sessionId?: string;
  title?: string;
  confirmationToken: string;
  status?: string;
  hasDeletions?: boolean;
  actions: ProposedActionItem[];
  expiresAt?: string;
}

export interface ActionCardData {
  id: string;
  proposalId?: string;
  title: string;
  whatChanged: string | string[];
  whyItChanged: string;
  whatIsAffected: string;
  applied: boolean;
  requiresConfirmation?: boolean;
  confirmationToken?: string;
  actionType?: string;
  targetId?: string;
  hasDeletions?: boolean;
  actions?: ProposedActionItem[];
  expiresAt?: string;
}

export interface ChatMessage {
  id: string;
  sessionId?: string;
  sender: 'user' | 'assistant';
  text: string;
  actionCard?: ActionCardData | null;
  artifacts?: any[] | null;
  createdAt?: string;
  timestamp?: string;
}

export interface ChatSession {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  messages?: ChatMessage[];
  _count?: {
    messages: number;
  };
}

export interface ChatResponse {
  sessionId: string;
  userMessage: ChatMessage;
  assistantMessage: ChatMessage;
  actionCard?: ActionCardData;
  artifacts?: any[];
}

