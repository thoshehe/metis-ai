import { Router } from 'express';
import { UsersController } from './users.controller.js';
import { authenticate } from '../../core/middleware/auth.middleware.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import {
  updatePreferencesSchema,
  onboardingCompleteSchema,
} from './users.validation.js';

export const usersRouter = Router();

// All user routes require authentication
usersRouter.use(authenticate);

usersRouter.get('/me/preferences', UsersController.getPreferences);
usersRouter.put(
  '/me/preferences',
  validate(updatePreferencesSchema),
  UsersController.updatePreferences
);
usersRouter.post(
  '/onboarding/complete',
  validate(onboardingCompleteSchema),
  UsersController.completeOnboarding
);
usersRouter.post(
  '/me/onboarding-complete',
  validate(onboardingCompleteSchema),
  UsersController.completeOnboarding
);
