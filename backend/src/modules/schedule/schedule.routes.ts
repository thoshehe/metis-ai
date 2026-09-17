import { Router } from 'express';
import { ScheduleController } from './schedule.controller.js';
import { authenticate } from '../../core/middleware/auth.middleware.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import {
  getScheduleQuerySchema,
  createScheduleBlockSchema,
  updateScheduleBlockSchema,
  blockIdParamSchema,
  autoScheduleSchema,
} from './schedule.validation.js';

import { PlannerController } from '../planner/planner.controller.js';
import { generatePlanSchema } from '../planner/planner.validation.js';

export const scheduleRouter = Router();

scheduleRouter.use(authenticate);

scheduleRouter.get('/', validate(getScheduleQuerySchema), ScheduleController.getSchedule);
scheduleRouter.get('/blocks/:id', validate(blockIdParamSchema), ScheduleController.getBlockById);
scheduleRouter.get('/:id', validate(blockIdParamSchema), ScheduleController.getBlockById);
scheduleRouter.post('/blocks', validate(createScheduleBlockSchema), ScheduleController.createBlock);
scheduleRouter.put('/blocks/:id', validate(updateScheduleBlockSchema), ScheduleController.updateBlock);
scheduleRouter.delete('/blocks/:id', validate(blockIdParamSchema), ScheduleController.deleteBlock);

scheduleRouter.post('/auto-schedule', validate(autoScheduleSchema), ScheduleController.autoSchedule);
scheduleRouter.post('/generate', validate(generatePlanSchema), PlannerController.generatePlan);

