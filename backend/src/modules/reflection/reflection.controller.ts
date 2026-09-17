import { Request, Response, NextFunction } from 'express';
import { ReflectionService } from './reflection.service.js';
import { sendSuccess } from '../../core/utils/response.js';
import { UnauthorizedError, BadRequestError } from '../../core/errors/appError.js';
import {
  GetDailyReflectionQuery,
  GetWeeklyReflectionQuery,
  GetInsightsQuery,
  GetReflectionMetricsQuery,
} from './reflection.validation.js';

export class ReflectionController {
  public static async getDaily(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const query = req.query as unknown as GetDailyReflectionQuery;
      const result = await ReflectionService.computeReflection(req.user.id, {
        period: 'DAILY',
        startDate: query.date,
      });
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getWeekly(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const query = req.query as unknown as GetWeeklyReflectionQuery;
      if (query.startDate && query.endDate) {
        const start = new Date(query.startDate).getTime();
        const end = new Date(query.endDate).getTime();
        if (isNaN(start) || isNaN(end) || end < start) {
          throw new BadRequestError('Invalid date range: endDate must be on or after startDate');
        }
      }
      const result = await ReflectionService.computeReflection(req.user.id, {
        period: 'WEEKLY',
        startDate: query.startDate,
        endDate: query.endDate,
      });
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getInsights(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const query = req.query as unknown as GetInsightsQuery;
      const result = await ReflectionService.getMetrics(req.user.id, {
        range: query.range || 'week',
      });
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getMetrics(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await ReflectionService.getMetrics(
        req.user.id,
        req.query as unknown as GetReflectionMetricsQuery
      );
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async compute(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await ReflectionService.computeMetrics(req.user.id, req.body);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }
}
