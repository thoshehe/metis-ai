import { Router } from 'express';
import { AuthController } from './auth.controller.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import { authenticate } from '../../core/middleware/auth.middleware.js';
import { authRateLimiter } from '../../core/middleware/rateLimiter.middleware.js';
import {
  signupSchema,
  loginSchema,
  refreshSchema,
  logoutSchema,
} from './auth.validation.js';

export const authRouter = Router();

// Public routes (Rate-limited)
authRouter.post('/signup', authRateLimiter, validate(signupSchema), AuthController.signup);
authRouter.post('/login', authRateLimiter, validate(loginSchema), AuthController.login);
authRouter.post('/refresh', authRateLimiter, validate(refreshSchema), AuthController.refresh);

// Protected routes
authRouter.post('/logout', authenticate, validate(logoutSchema), AuthController.logout);
authRouter.get('/me', authenticate, AuthController.me);
