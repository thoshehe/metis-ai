import { z } from 'zod';
import { CalendarProvider, CalendarEventType } from '@prisma/client';

export const connectCalendarSchema = {
  body: z.object({
    provider: z.nativeEnum(CalendarProvider),
    code: z.string().optional(),
    accessToken: z.string().optional(),
    refreshToken: z.string().optional(),
    externalCalendarId: z.string().optional().default('primary'),
  }),
};

export const syncCalendarSchema = {
  body: z.object({
    connectionId: z.string().uuid().optional(),
    days: z.number().int().min(1).max(90).optional().default(14),
  }).optional(),
};

export const connectionIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid calendar connection ID format'),
  }),
};

export const createCalendarEventSchema = {
  body: z.object({
    title: z.string().min(1, 'Event title is required'),
    description: z.string().optional().nullable(),
    startTime: z.string().datetime({ message: 'startTime must be a valid ISO datetime' }),
    endTime: z.string().datetime({ message: 'endTime must be a valid ISO datetime' }),
    eventType: z.nativeEnum(CalendarEventType).optional().default(CalendarEventType.FIXED_EVENT),
  }).refine((data) => new Date(data.endTime) > new Date(data.startTime), {
    message: 'endTime must be strictly after startTime',
    path: ['endTime'],
  }),
};

export const updateCalendarEventSchema = {
  params: z.object({
    id: z.string().uuid('Invalid calendar event ID format'),
  }),
  body: z.object({
    title: z.string().min(1, 'Event title cannot be empty').optional(),
    description: z.string().optional().nullable(),
    startTime: z.string().datetime({ message: 'startTime must be a valid ISO datetime' }).optional(),
    endTime: z.string().datetime({ message: 'endTime must be a valid ISO datetime' }).optional(),
    eventType: z.nativeEnum(CalendarEventType).optional(),
  }).refine(
    (data) => {
      if (data.startTime && data.endTime) {
        return new Date(data.endTime) > new Date(data.startTime);
      }
      return true;
    },
    {
      message: 'endTime must be strictly after startTime',
      path: ['endTime'],
    }
  ),
};

export const eventIdParamSchema = {
  params: z.object({
    id: z.string().uuid('Invalid calendar event ID format'),
  }),
};

export const listCalendarEventsSchema = {
  query: z.object({
    startDate: z.string().datetime().optional(),
    endDate: z.string().datetime().optional(),
    eventType: z.nativeEnum(CalendarEventType).optional(),
  }),
};

export type ConnectCalendarInput = z.infer<typeof connectCalendarSchema.body>;
export type SyncCalendarInput = z.infer<NonNullable<typeof syncCalendarSchema.body>>;
export type CreateCalendarEventInput = z.input<typeof createCalendarEventSchema.body>;
export type UpdateCalendarEventInput = z.input<typeof updateCalendarEventSchema.body>;
export type ListCalendarEventsQuery = z.infer<typeof listCalendarEventsSchema.query>;
