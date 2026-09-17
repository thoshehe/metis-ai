import { Router } from 'express';
import { ReflectionController } from './reflection.controller.js';
import { authenticate } from '../../core/middleware/auth.middleware.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import {
  getDailyReflectionSchema,
  getWeeklyReflectionSchema,
  getInsightsSchema,
  getReflectionMetricsSchema,
  computeMetricsSchema,
} from './reflection.validation.js';

export const reflectionRouter = Router();

// Strictly authenticate all reflection routes to enforce user scoping
reflectionRouter.use(authenticate);

// Phase 5 reflection endpoints
reflectionRouter.get('/daily', validate(getDailyReflectionSchema), ReflectionController.getDaily);
reflectionRouter.get('/weekly', validate(getWeeklyReflectionSchema), ReflectionController.getWeekly);
reflectionRouter.get('/insights', validate(getInsightsSchema), ReflectionController.getInsights);

// Backwards-compatible routes for Phase 1-4 callers
reflectionRouter.get('/metrics', validate(getReflectionMetricsSchema), ReflectionController.getMetrics);
reflectionRouter.post('/compute', validate(computeMetricsSchema), ReflectionController.compute);
