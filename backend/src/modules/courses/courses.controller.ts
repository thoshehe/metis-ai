import { Request, Response, NextFunction } from 'express';
import { CoursesService } from './courses.service.js';
import { sendSuccess } from '../../core/utils/response.js';
import { UnauthorizedError } from '../../core/errors/appError.js';

export class CoursesController {
  public static async listCourses(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const courses = await CoursesService.listCourses(req.user.id);
      sendSuccess(res, courses, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async getCourseById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const course = await CoursesService.getCourseById(req.user.id, req.params.id!);
      sendSuccess(res, course, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async createCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const course = await CoursesService.createCourse(req.user.id, req.body);
      sendSuccess(res, course, 201);
    } catch (error) {
      next(error);
    }
  }

  public static async updateCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const course = await CoursesService.updateCourse(req.user.id, req.params.id!, req.body);
      sendSuccess(res, course, 200);
    } catch (error) {
      next(error);
    }
  }

  public static async deleteCourse(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      if (!req.user) throw new UnauthorizedError();
      const result = await CoursesService.deleteCourse(req.user.id, req.params.id!);
      sendSuccess(res, result, 200);
    } catch (error) {
      next(error);
    }
  }
}
