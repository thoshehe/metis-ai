import { Router } from 'express';
import { GoalsController } from './goals.controller.js';
import { authenticate } from '../../core/middleware/auth.middleware.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import {
  reviewedDraftsSchema,
  createGoalSchema,
  updateGoalSchema,
  goalIdParamSchema,
  decomposeGoalSchema,
  planGoalSchema,
} from './goals.validation.js';

export const goalsRouter = Router();

goalsRouter.use(authenticate);

goalsRouter.get('/', GoalsController.listGoals);
goalsRouter.post('/', validate(createGoalSchema), GoalsController.createGoal);
goalsRouter.get('/:id', validate(goalIdParamSchema), GoalsController.getGoalById);
goalsRouter.put('/:id', validate(updateGoalSchema), GoalsController.updateGoal);
goalsRouter.delete('/:id', validate(goalIdParamSchema), GoalsController.deleteGoal);

// Sub-resources
goalsRouter.get('/:id/tasks', validate(goalIdParamSchema), GoalsController.getGoalTasks);
goalsRouter.post('/:id/decompose', validate(decomposeGoalSchema), GoalsController.decomposeGoal);
goalsRouter.post('/:id/plan', validate(planGoalSchema), GoalsController.planGoal);
goalsRouter.get('/:id/preview', validate(goalIdParamSchema), GoalsController.getGoalPreview);
goalsRouter.get('/:id/progress', validate(goalIdParamSchema), GoalsController.getGoalProgress);


goalsRouter.post('/:id/review', validate(reviewedDraftsSchema), GoalsController.reviewDrafts);
