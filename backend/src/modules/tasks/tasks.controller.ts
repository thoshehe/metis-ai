import { Request, Response, NextFunction } from 'express';
import { TasksService } from './tasks.service.js';
import { sendSuccess } from '../../core/utils/response.js';
import { UnauthorizedError } from '../../core/errors/appError.js';
import { ListTasksQuery } from './tasks.validation.js';

export class TasksController {
  public static async listTasks(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await TasksService.listTasks(req.user.id, req.query as unknown as ListTasksQuery);
      sendSuccess(res, result.tasks, 200, result.meta);
    } catch (error) {
      next(error);
    }
  }

  public static async getTaskById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const task = await TasksService.getTaskById(req.user.id, req.params.id!);
      sendSuccess(res, task, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async createTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const task = await TasksService.createTask(req.user.id, req.body);
      sendSuccess(res, task, 201);
    } catch (error) {
      next(error);
    }
  }

  public static async updateTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const task = await TasksService.updateTask(req.user.id, req.params.id!, req.body);
      sendSuccess(res, task, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async deleteTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await TasksService.deleteTask(req.user.id, req.params.id!);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async completeTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await TasksService.completeTask(req.user.id, req.params.id!, req.body);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async skipTask(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await TasksService.skipTask(req.user.id, req.params.id!, req.body);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }
}
