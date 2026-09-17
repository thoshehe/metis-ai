import { Router } from 'express';
import { ReplanController } from './replan.controller.js';
import { authenticate } from '../../core/middleware/auth.middleware.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import {
  getReplanFeedSchema,
  replanIdParamSchema,
  triggerReplanSchema,
} from './replan.validation.js';

export const replanRouter = Router();

replanRouter.use(authenticate);

replanRouter.get('/feed', validate(getReplanFeedSchema), ReplanController.getFeed);
replanRouter.post('/:id/accept', validate(replanIdParamSchema), ReplanController.accept);
replanRouter.post('/:id/undo', validate(replanIdParamSchema), ReplanController.undo);
replanRouter.post('/trigger', validate(triggerReplanSchema), ReplanController.trigger);
