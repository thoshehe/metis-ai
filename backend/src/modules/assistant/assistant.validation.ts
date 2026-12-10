import { z } from 'zod';

export const chatRequestSchema = {
  body: z.object({
    requestId: z.string().uuid().optional(),
    message: z.string().min(1, 'Message cannot be empty'),
    sessionId: z.string().uuid().optional(),
  }),
};

export const createSessionSchema = {
  body: z.object({
    title: z.string().optional(),
  }),
};

export const sessionIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid session ID format'),
  }),
};

export type ChatRequestInput = z.infer<typeof chatRequestSchema.body>;
export type CreateSessionInput = z.infer<typeof createSessionSchema.body>;
