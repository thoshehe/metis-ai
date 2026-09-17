import { Request, Response, NextFunction } from 'express';
import { ProactivePlanningService } from './proactive.service.js';
import { sendSuccess } from '../../core/utils/response.js';
import { UnauthorizedError, BadRequestError } from '../../core/errors/appError.js';
import { GetPlanningRisksQuery } from './proactive.validation.js';

export class ProactivePlanningController {
  public static async getPlanningRisks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const query = req.query as unknown as GetPlanningRisksQuery;

      if (query.startDate && query.endDate) {
        const start = new Date(query.startDate).getTime();
        const end = new Date(query.endDate).getTime();
        if (isNaN(start) || isNaN(end) || end < start) {
          throw new BadRequestError('Invalid date range: endDate must be on or after startDate');
        }
      }

      const result = await ProactivePlanningService.analyzePlanningRisks(req.user.id, {
        startDate: query.startDate,
        endDate: query.endDate,
        horizonDays: query.horizonDays,
        severityFilter: query.severity,
      });

      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }
}
