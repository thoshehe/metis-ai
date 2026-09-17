import { Request, Response, NextFunction } from 'express';
import { ScheduleService } from './schedule.service.js';
import { sendSuccess } from '../../core/utils/response.js';
import { UnauthorizedError } from '../../core/errors/appError.js';
import { GetScheduleQuery } from './schedule.validation.js';

export class ScheduleController {
  public static async getSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await ScheduleService.getSchedule(
        req.user.id,
        req.query as unknown as GetScheduleQuery
      );
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getBlockById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const block = await ScheduleService.getBlockById(req.user.id, req.params.id!);
      sendSuccess(res, block, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async createBlock(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const block = await ScheduleService.createBlock(req.user.id, req.body);
      sendSuccess(res, block, 201);
    } catch (error) {
      next(error);
    }
  }

  public static async updateBlock(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const block = await ScheduleService.updateBlock(req.user.id, req.params.id!, req.body);
      sendSuccess(res, block, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async deleteBlock(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await ScheduleService.deleteBlock(req.user.id, req.params.id!);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async autoSchedule(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await ScheduleService.runAutoSchedule(req.user.id, req.body);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }
}
