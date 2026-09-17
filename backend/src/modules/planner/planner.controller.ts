import { Request, Response, NextFunction } from 'express';
import { PlannerService } from './planner.service.js';
import { ReplanningService } from './replanning.service.js';
import { sendSuccess } from '../../core/utils/response.js';
import { UnauthorizedError } from '../../core/errors/appError.js';

export class PlannerController {
  public static async generatePlan(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        throw new UnauthorizedError('User must be authenticated');
      }

      const result = await PlannerService.generatePlan(userId, req.body);

      sendSuccess(
        res,
        result,
        200,
        {
          message: `Deterministic schedule generated: ${result.metadata.tasksScheduled} task(s) scheduled, ${result.metadata.tasksUnscheduled} unscheduled.`,
        }
      );
    } catch (error) {
      next(error);
    }
  }

  public static async replanSchedule(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        throw new UnauthorizedError('User must be authenticated');
      }

      const result = await ReplanningService.replanSchedule(userId, req.body);

      sendSuccess(
        res,
        result,
        200,
        {
          message: `Adaptive replanning completed for trigger ${result.metadata.trigger}. ${result.changedBlocks.length} block(s) changed, ${result.unscheduledTasks.length} task(s) unscheduled.`,
        }
      );
    } catch (error) {
      next(error);
    }
  }

  public static async undoReplan(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        throw new UnauthorizedError('User must be authenticated');
      }

      const result = await ReplanningService.undoReplan(userId, req.params.id as string);

      sendSuccess(res, result, 200, {
        message: result.message,
      });
    } catch (error) {
      next(error);
    }
  }

  public static async getScheduleQuality(req: Request, res: Response, next: NextFunction) {
    try {
      const userId = (req as any).user?.id;
      if (!userId) {
        throw new UnauthorizedError('User must be authenticated');
      }

      const result = await PlannerService.getScheduleQuality(userId);

      sendSuccess(res, result, 200, {
        message: result.summary,
      });
    } catch (error) {
      next(error);
    }
  }
}

