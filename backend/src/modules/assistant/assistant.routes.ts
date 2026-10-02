import { Router } from 'express';
import { AssistantController } from './assistant.controller.js';
import { authenticate } from '../../core/middleware/auth.middleware.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import {
  chatRequestSchema,
  createSessionSchema,
  sessionIdParamSchema,
} from './assistant.validation.js';

export const assistantRouter = Router();

assistantRouter.use(authenticate);

assistantRouter.post('/chat', validate(chatRequestSchema), AssistantController.chat);
assistantRouter.post('/chat/stream', validate(chatRequestSchema), AssistantController.chatStream);
assistantRouter.get('/sessions', AssistantController.listSessions);
assistantRouter.post('/sessions', validate(createSessionSchema), AssistantController.createSession);
assistantRouter.get('/sessions/:id', validate(sessionIdParamSchema), AssistantController.getSessionById);
assistantRouter.delete('/sessions/:id', validate(sessionIdParamSchema), AssistantController.deleteSession);

// User-Confirmed CRUD Action Proposals
assistantRouter.post('/proposals', AssistantController.createProposal);
assistantRouter.get('/proposals/:id', AssistantController.getProposal);
assistantRouter.post('/proposals/:id/confirm', AssistantController.confirmProposal);
assistantRouter.post('/proposals/:id/confirm-stream', AssistantController.confirmProposalStream);
assistantRouter.post('/proposals/:id/cancel', AssistantController.cancelProposal);

