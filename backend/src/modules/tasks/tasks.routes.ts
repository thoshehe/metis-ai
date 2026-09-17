import { Router } from 'express';
import { TasksController } from './tasks.controller.js';
import { authenticate } from '../../core/middleware/auth.middleware.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import {
  listTasksSchema,
  createTaskSchema,
  updateTaskSchema,
  taskIdParamSchema,
  completeTaskSchema,
  skipTaskSchema,
} from './tasks.validation.js';

export const tasksRouter = Router();

tasksRouter.use(authenticate);

tasksRouter.get('/', validate(listTasksSchema), TasksController.listTasks);
tasksRouter.post('/', validate(createTaskSchema), TasksController.createTask);
tasksRouter.get('/:id', validate(taskIdParamSchema), TasksController.getTaskById);
tasksRouter.put('/:id', validate(updateTaskSchema), TasksController.updateTask);
tasksRouter.delete('/:id', validate(taskIdParamSchema), TasksController.deleteTask);

tasksRouter.patch('/:id/complete', validate(completeTaskSchema), TasksController.completeTask);
tasksRouter.patch('/:id/skip', validate(skipTaskSchema), TasksController.skipTask);
