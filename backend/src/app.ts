import express, { Express, Request, Response } from 'express';
import helmet from 'helmet';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { requestLogger } from './core/middleware/logger.middleware.js';
import { errorHandler } from './core/middleware/error.middleware.js';
import { sendSuccess } from './core/utils/response.js';
import { NotFoundError } from './core/errors/appError.js';
import { config, parseAllowedOrigins } from './config/env.js';

// Module Routers
import { authRouter } from './modules/auth/auth.routes.js';
import { usersRouter } from './modules/users/users.routes.js';
import { goalsRouter } from './modules/goals/goals.routes.js';
import { tasksRouter } from './modules/tasks/tasks.routes.js';
import { scheduleRouter } from './modules/schedule/schedule.routes.js';
import { replanRouter } from './modules/replan/replan.routes.js';
import { calendarRouter } from './modules/calendar/calendar.routes.js';
import { reflectionRouter } from './modules/reflection/reflection.routes.js';
import { assistantRouter } from './modules/assistant/assistant.routes.js';
import { coursesRouter } from './modules/courses/courses.routes.js';
import { availabilityRouter } from './modules/availability/availability.routes.js';
import { plannerRouter } from './modules/planner/planner.routes.js';

export function isOriginAllowed(
  origin: string | undefined,
  options: { isProduction: boolean; allowedOrigins: string[] } = {
    isProduction: config.isProduction,
    allowedOrigins: config.cors.allowedOrigins,
  }
): boolean {
  if (!origin) return true;
  if (options.allowedOrigins.includes(origin)) return true;
  if (!options.isProduction && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin)) {
    return true;
  }
  return false;
}

export function createApp(): Express {
  const app = express();
  const isProduction = process.env.NODE_ENV === 'production';
  const runtimeAllowedOrigins =
    parseAllowedOrigins(process.env.CORS_ORIGINS || process.env.CORS_ORIGIN);
  const effectiveOrigins =
    runtimeAllowedOrigins.length > 0 ? runtimeAllowedOrigins : config.cors.allowedOrigins;

  // Security & Core Middlewares
  app.use(
    helmet({
      contentSecurityPolicy: isProduction
        ? {
            directives: {
              defaultSrc: ["'self'"],
              scriptSrc: ["'self'"],
              styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
              fontSrc: ["'self'", 'data:', 'https://fonts.gstatic.com'],
              imgSrc: ["'self'", 'data:', 'blob:'],
              connectSrc: ["'self'", ...effectiveOrigins],
              objectSrc: ["'none'"],
              frameAncestors: ["'none'"],
            },
          }
        : false, // Allow Vite HMR and dev inline scripts in development
    })
  );
  app.use(
    cors({
      origin(origin, callback) {
        callback(null, isOriginAllowed(origin, { isProduction, allowedOrigins: effectiveOrigins }));
      },
    })
  );
  app.use(express.json());
  app.use(express.urlencoded({ extended: true }));
  app.use(requestLogger);

  // Serve static assets from frontend build directory
  const frontendDir = fs.existsSync(path.resolve(process.cwd(), '../frontend/dist'))
    ? path.resolve(process.cwd(), '../frontend/dist')
    : fs.existsSync(path.resolve(process.cwd(), 'frontend/dist'))
    ? path.resolve(process.cwd(), 'frontend/dist')
    : fs.existsSync(path.resolve(process.cwd(), '../frontend'))
    ? path.resolve(process.cwd(), '../frontend')
    : path.resolve(process.cwd(), 'frontend');
  app.use(express.static(frontendDir));

  // Browser navigations share paths such as /goals with unversioned JSON clients.
  app.get('*', (req, res, next) => {
    if (!req.path.startsWith('/api/') && req.path !== '/health' &&
        req.headers.accept?.includes('text/html')) {
      res.sendFile(path.join(frontendDir, 'index.html'));
      return;
    }
    next();
  });

  // Health Check Endpoint
  app.get('/health', (_req: Request, res: Response) => {
    sendSuccess(res, {
      status: 'healthy',
      service: 'ZeitPlan AI Assistant Backend',
      timestamp: new Date().toISOString(),
      uptime: process.uptime(),
      version: '1.0.0',
    });
  });

  // Mount API feature routes directly (per spec) and with /api/v1 prefix
  const registerRoutes = (router: express.Router) => {
    router.get('/health', (_req: Request, res: Response) => {
      sendSuccess(res, {
        status: 'healthy',
        service: 'ZeitPlan AI Assistant Backend',
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        version: '1.0.0',
      });
    });
    router.use('/auth', authRouter);
    router.use('/users', usersRouter);
    router.use('/goals', goalsRouter);
    router.use('/tasks', tasksRouter);
    router.use('/schedule', scheduleRouter);
    router.use('/replan', replanRouter);
    router.use('/calendar', calendarRouter);
    router.use('/reflection', reflectionRouter);
    router.use('/assistant', assistantRouter);
    router.use('/courses', coursesRouter);
    router.use('/availability', availabilityRouter);
    router.use('/planner', plannerRouter);
  };

  // Mount at root API routes
  registerRoutes(app);

  // Also mount at /api and /api/v1 for versioned/unversioned API clients
  const apiV1Router = express.Router();
  registerRoutes(apiV1Router);
  app.use('/api', apiV1Router);
  app.use('/api/v1', apiV1Router);

  // Fallback to index.html for SPA page navigation when not an API route
  app.get('*', (req: Request, res: Response, next) => {
    if (
      req.path.startsWith('/api') ||
      req.path.startsWith('/auth') ||
      req.path.startsWith('/users') ||
      req.path.startsWith('/goals') ||
      req.path.startsWith('/tasks') ||
      req.path.startsWith('/schedule') ||
      req.path.startsWith('/replan') ||
      req.path.startsWith('/calendar') ||
      req.path.startsWith('/reflection') ||
      req.path.startsWith('/assistant') ||
      req.path.startsWith('/courses') ||
      req.path.startsWith('/availability') ||
      req.path.startsWith('/planner')
    ) {
      return next(new NotFoundError(`API endpoint not found: ${req.method} ${req.originalUrl}`));
    }
    res.sendFile(path.join(frontendDir, 'index.html'));
  });

  // Global Error Handler
  app.use(errorHandler);

  return app;
}
