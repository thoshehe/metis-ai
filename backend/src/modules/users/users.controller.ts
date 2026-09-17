import { Request, Response, NextFunction } from 'express';
import { UsersService } from './users.service.js';
import { sendSuccess } from '../../core/utils/response.js';
import { UnauthorizedError } from '../../core/errors/appError.js';

export class UsersController {
  public static async getPreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const preferences = await UsersService.getPreferences(req.user.id);
      sendSuccess(res, preferences, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async updatePreferences(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const updated = await UsersService.updatePreferences(req.user.id, req.body);
      sendSuccess(res, updated, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async completeOnboarding(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const updatedUser = await UsersService.completeOnboarding(req.user.id, req.body);
      sendSuccess(res, updatedUser, 200);
    } catch (error) {
      next(error);
    }
  }
}
