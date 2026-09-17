import { Request, Response, NextFunction } from 'express';
import { CalendarService } from './calendar.service.js';
import { sendSuccess } from '../../core/utils/response.js';
import { UnauthorizedError } from '../../core/errors/appError.js';

export class CalendarController {
  public static async getConnections(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const connections = await CalendarService.getConnections(req.user.id);
      sendSuccess(res, connections, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async connect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await CalendarService.connectCalendar(req.user.id, req.body);
      sendSuccess(res, result, 201);
    } catch (error) {
      next(error);
    }
  }

  public static async sync(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await CalendarService.syncCalendar(req.user.id, req.body);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async disconnect(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await CalendarService.disconnectCalendar(req.user.id, req.params.id!);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async listEvents(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const events = await CalendarService.listEvents(req.user.id, req.query as any);
      sendSuccess(res, events, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getEventById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const event = await CalendarService.getEventById(req.user.id, req.params.id!);
      sendSuccess(res, event, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async createEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const event = await CalendarService.createEvent(req.user.id, req.body);
      sendSuccess(res, event, 201);
    } catch (error) {
      next(error);
    }
  }

  public static async updateEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const event = await CalendarService.updateEvent(req.user.id, req.params.id!, req.body);
      sendSuccess(res, event, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async deleteEvent(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await CalendarService.deleteEvent(req.user.id, req.params.id!);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }
}
