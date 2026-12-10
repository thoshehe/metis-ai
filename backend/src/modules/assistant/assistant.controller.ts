import { Request, Response, NextFunction } from 'express';
import { AssistantService } from './assistant.service.js';
import { AssistantProposalService } from './assistant.proposal.service.js';
import { sendSuccess } from '../../core/utils/response.js';
import { UnauthorizedError } from '../../core/errors/appError.js';

export class AssistantController {
  public static async chat(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { message, sessionId } = req.body;
      const result = req.body.requestId ? await AssistantService.chatStream(req.user.id, message, sessionId, undefined, req.body.requestId)
        : await AssistantService.chat(req.user.id, message, sessionId);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async chatStream(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { message, sessionId } = req.body;

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const sendEvent = (event: string, data: any) => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      const result = await AssistantService.chatStream(
        req.user.id,
        message,
        sessionId,
        {
          onStatus: (status) => sendEvent('status', { status }),
          onToken: (token) => sendEvent('token', { token }),
          onActionCard: (actionCard) => sendEvent('actionCard', { actionCard }),
          onArtifact: (artifact) => sendEvent('artifact', { artifact }),
        }, req.body.requestId
      );

      sendEvent('done', result);
      res.end();
    } catch (error: any) {
      if (!res.headersSent) {
        return next(error);
      }
      res.write(`event: error\ndata: ${JSON.stringify({ error: 'Chat interrupted. Refresh the conversation before retrying.' })}\n\n`);
      res.end();
    }
  }

  public static async listSessions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const sessions = await AssistantService.listSessions(req.user.id);
      sendSuccess(res, sessions, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getSessionById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const session = await AssistantService.getSessionById(req.user.id, req.params.id!);
      sendSuccess(res, session, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async createSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const session = await AssistantService.createSession(req.user.id, req.body?.title);
      sendSuccess(res, session, 201);
    } catch (error) {
      next(error);
    }
  }

  public static async deleteSession(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await AssistantService.deleteSession(req.user.id, req.params.id!);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const proposal = await AssistantProposalService.getProposalById(req.user.id, req.params.id!);
      sendSuccess(res, proposal, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async confirmProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { confirmationToken } = req.body;
      const result = await AssistantProposalService.confirmProposal(
        req.user.id,
        req.params.id!,
        confirmationToken
      );
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async confirmProposalStream(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { confirmationToken } = req.body;

      res.setHeader('Content-Type', 'text/event-stream');
      res.setHeader('Cache-Control', 'no-cache');
      res.setHeader('Connection', 'keep-alive');
      res.flushHeaders?.();

      const sendEvent = (event: string, data: any) => {
        res.write(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`);
      };

      sendEvent('progress', {
        status: 'CONFIRMED',
        message: 'Request confirmed by user. Executing changes...',
      });

      const result = await AssistantProposalService.confirmProposal(
        req.user.id,
        req.params.id!,
        confirmationToken,
        (step) => sendEvent('progress', step)
      );

      sendEvent('done', result);
      res.end();
    } catch (error: any) {
      if (!res.headersSent) {
        return next(error);
      }
      res.write(`event: error\ndata: ${JSON.stringify({ error: 'Could not confirm these changes. Refresh the conversation.' })}\n\n`);
      res.end();
    }
  }

  public static async createProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { actions, sessionId } = req.body;
      const result = await AssistantProposalService.createProposal(req.user.id, sessionId, actions);
      sendSuccess(res, result, 201);
    } catch (error) {
      next(error);
    }
  }

  public static async cancelProposal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await AssistantProposalService.cancelProposal(req.user.id, req.params.id!);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }
}
