import { Request, Response, NextFunction } from 'express';
import { AvailabilityService } from './availability.service.js';
import { sendSuccess } from '../../core/utils/response.js';
import { UnauthorizedError } from '../../core/errors/appError.js';

export class AvailabilityController {
  public static async listAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const records = await AvailabilityService.listAvailability(req.user.id, req.query as any);
      sendSuccess(res, records, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getAvailabilityById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const record = await AvailabilityService.getAvailabilityById(req.user.id, req.params.id!);
      sendSuccess(res, record, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async createAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const record = await AvailabilityService.createAvailability(req.user.id, req.body);
      sendSuccess(res, record, 201);
    } catch (error) {
      next(error);
    }
  }

  public static async updateAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const record = await AvailabilityService.updateAvailability(req.user.id, req.params.id!, req.body);
      sendSuccess(res, record, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async deleteAvailability(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await AvailabilityService.deleteAvailability(req.user.id, req.params.id!);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }
}
