import { Router } from 'express';
import { PlannerController } from './planner.controller.js';
import { authenticate } from '../../core/middleware/auth.middleware.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import {
  generatePlanSchema,
  replanScheduleSchema,
  replanIdParamSchema,
} from './planner.validation.js';

import { ProactivePlanningController } from '../proactive/proactive.controller.js';
import { getPlanningRisksSchema } from '../proactive/proactive.validation.js';

export const plannerRouter = Router();

plannerRouter.use(authenticate);

plannerRouter.get(
  '/risks',
  validate(getPlanningRisksSchema),
  ProactivePlanningController.getPlanningRisks
);

plannerRouter.get(
  '/quality',
  PlannerController.getScheduleQuality
);


plannerRouter.post(
  '/generate',
  validate(generatePlanSchema),
  PlannerController.generatePlan
);

plannerRouter.post(
  '/replan',
  validate(replanScheduleSchema),
  PlannerController.replanSchedule
);

plannerRouter.post(
  '/replan/:id/undo',
  validate(replanIdParamSchema),
  PlannerController.undoReplan
);
