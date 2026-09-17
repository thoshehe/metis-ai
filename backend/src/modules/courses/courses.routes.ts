import { Router } from 'express';
import { CoursesController } from './courses.controller.js';
import { authenticate } from '../../core/middleware/auth.middleware.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import {
  createCourseSchema,
  updateCourseSchema,
  courseIdParamSchema,
} from './courses.validation.js';

export const coursesRouter = Router();

coursesRouter.use(authenticate);

coursesRouter.get('/', CoursesController.listCourses);
coursesRouter.get('/:id', validate(courseIdParamSchema), CoursesController.getCourseById);
coursesRouter.post('/', validate(createCourseSchema), CoursesController.createCourse);
coursesRouter.put('/:id', validate(updateCourseSchema), CoursesController.updateCourse);
coursesRouter.delete('/:id', validate(courseIdParamSchema), CoursesController.deleteCourse);
