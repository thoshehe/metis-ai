import { Request, Response, NextFunction } from 'express';
import { ReplanService } from './replan.service.js';
import { sendSuccess } from '../../core/utils/response.js';
import { UnauthorizedError } from '../../core/errors/appError.js';
import { GetReplanFeedQuery } from './replan.validation.js';

export class ReplanController {
  public static async getFeed(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await ReplanService.getFeed(
        req.user.id,
        req.query as unknown as GetReplanFeedQuery
      );
      sendSuccess(res, result.events, 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  public static async accept(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await ReplanService.acceptReplan(req.user.id, req.params.id!);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async undo(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await ReplanService.undoReplan(req.user.id, req.params.id!);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async trigger(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await ReplanService.triggerReplan(req.user.id, req.body);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }
}
