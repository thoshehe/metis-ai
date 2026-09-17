import rateLimit from 'express-rate-limit';
import { config } from '../../config/env.js';
import { sendError } from '../utils/response.js';

export const standardRateLimiter = rateLimit({
  windowMs: config.rateLimit.windowMs,
  max: config.rateLimit.maxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res) => {
    sendError(res, 429, 'TOO_MANY_REQUESTS', 'Too many requests, please try again later.');
  },
});

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: config.rateLimit.authMaxRequests,
  standardHeaders: true,
  legacyHeaders: false,
  message: 'Too many authentication attempts from this IP, please try again after 15 minutes.',
  handler: (_req, res) => {
    sendError(res, 429, 'AUTH_RATE_LIMIT_EXCEEDED', 'Too many authentication attempts. Please try again after 15 minutes.');
  },
});
