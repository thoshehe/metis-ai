import { z } from 'zod';
import { ReplanTrigger, ReplanUserAction } from '@prisma/client';

export const getReplanFeedSchema = {
  query: z.object({
    status: z.nativeEnum(ReplanUserAction).optional(),
    triggeredBy: z.nativeEnum(ReplanTrigger).optional(),
    page: z.string().regex(/^\d+$/).transform(Number).optional().default('1'),
    limit: z.string().regex(/^\d+$/).transform(Number).optional().default('20'),
  }),
};

export const replanIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid replan event ID format'),
  }),
};

export const triggerReplanSchema = {
  body: z.object({
    reason: z.string().optional(),
    triggeredBy: z.nativeEnum(ReplanTrigger).optional().default(ReplanTrigger.MANUAL),
    affectedTaskIds: z.array(z.string().uuid()).optional(),
  }).optional(),
};

export type GetReplanFeedQuery = z.infer<typeof getReplanFeedSchema.query>;
export type TriggerReplanInput = z.infer<NonNullable<typeof triggerReplanSchema.body>>;
