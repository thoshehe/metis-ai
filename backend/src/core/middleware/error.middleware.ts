import { Request, Response, NextFunction } from 'express';
import { AppError } from '../errors/appError.js';
import { sendError } from '../utils/response.js';
import { config } from '../../config/env.js';

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  if (err instanceof AppError) {
    sendError(res, err.statusCode, err.code, err.message, err.details);
    return;
  }

  // Handle Prisma Known Errors (like unique constraint violation)
  if (err.name === 'PrismaClientKnownRequestError') {
    const prismaError = err as unknown as { code: string; meta?: { target?: string[] } };
    if (prismaError.code === 'P2002') {
      const field = prismaError.meta?.target?.join(', ') || 'field';
      sendError(res, 409, 'CONFLICT', `A record with this ${field} already exists.`);
      return;
    }
    if (prismaError.code === 'P2025') {
      sendError(res, 404, 'NOT_FOUND', 'Requested record not found in database.');
      return;
    }
  }

  // Handle JSON parsing errors in body
  if (err instanceof SyntaxError && 'status' in err && err.status === 400 && 'body' in err) {
    sendError(res, 400, 'INVALID_JSON', 'Malformed JSON in request body.');
    return;
  }

  // Fallback for unhandled unexpected errors
  const message = config.isProduction
    ? 'An unexpected error occurred. Please try again later.'
    : err.message || 'Internal server error';

  const details = config.isProduction ? undefined : { stack: err.stack };

  sendError(res, 500, 'INTERNAL_SERVER_ERROR', message, details);
}
