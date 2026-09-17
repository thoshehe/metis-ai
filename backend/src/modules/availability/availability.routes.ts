import { Router } from 'express';
import { AvailabilityController } from './availability.controller.js';
import { authenticate } from '../../core/middleware/auth.middleware.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import {
  createAvailabilitySchema,
  updateAvailabilitySchema,
  availabilityIdParamSchema,
  listAvailabilitySchema,
} from './availability.validation.js';

export const availabilityRouter = Router();

availabilityRouter.use(authenticate);

availabilityRouter.get('/', validate(listAvailabilitySchema), AvailabilityController.listAvailability);
availabilityRouter.post('/', validate(createAvailabilitySchema), AvailabilityController.createAvailability);
availabilityRouter.get('/:id', validate(availabilityIdParamSchema), AvailabilityController.getAvailabilityById);
availabilityRouter.put('/:id', validate(updateAvailabilitySchema), AvailabilityController.updateAvailability);
availabilityRouter.delete('/:id', validate(availabilityIdParamSchema), AvailabilityController.deleteAvailability);
