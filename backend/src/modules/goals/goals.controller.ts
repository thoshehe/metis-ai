import { Request, Response, NextFunction } from 'express';
import { GoalsService } from './goals.service.js';
import { sendSuccess } from '../../core/utils/response.js';
import { UnauthorizedError } from '../../core/errors/appError.js';

export class GoalsController {
  public static async reviewDrafts(req: Request, res: Response, next: NextFunction) {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { GoalPlanningService } = await import('./goalPlanning.service.js');
      const result = await GoalPlanningService.reviewDrafts(req.user.id, String(req.params.id), req.body.drafts, req.body.confirm);
      sendSuccess(res, result, 200);
    } catch (error) { next(error); }
  }

  public static async listGoals(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const status = req.query.status as string | undefined;
      const goals = await GoalsService.listGoals(req.user.id, status);
      sendSuccess(res, goals, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getGoalById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const goal = await GoalsService.getGoalById(req.user.id, req.params.id!);
      sendSuccess(res, goal, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async createGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await GoalsService.createGoal(req.user.id, req.body);
      sendSuccess(res, result, 201);
    } catch (error) {
      next(error);
    }
  }

  public static async updateGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const goal = await GoalsService.updateGoal(req.user.id, req.params.id!, req.body);
      sendSuccess(res, goal, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async deleteGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await GoalsService.deleteGoal(req.user.id, req.params.id!);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getGoalTasks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const tasks = await GoalsService.getGoalTasks(req.user.id, req.params.id!);
      sendSuccess(res, tasks, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async decomposeGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { GoalPlanningService } = await import('./goalPlanning.service.js');
      const autoCreateTasks = req.body?.autoCreateTasks !== false;
      const result = await GoalPlanningService.decomposeGoal(req.user.id, req.params.id!, {
        autoPersist: autoCreateTasks,
      });
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async planGoal(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { GoalPlanningService } = await import('./goalPlanning.service.js');
      const confirm = req.body?.confirm === true;
      const result = await GoalPlanningService.planGoal(req.user.id, req.params.id!, { confirm });
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getGoalPreview(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { GoalPlanningService } = await import('./goalPlanning.service.js');
      const preview = await GoalPlanningService.getGoalPlanPreview(req.user.id, req.params.id!);
      sendSuccess(res, preview, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getGoalProgress(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const { GoalPlanningService } = await import('./goalPlanning.service.js');
      const progress = await GoalPlanningService.getGoalProgress(req.user.id, req.params.id!);
      sendSuccess(res, progress, 200);
    } catch (error) {
      next(error);
    }
  }
}
