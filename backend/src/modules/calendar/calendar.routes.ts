import { Router } from 'express';
import { CalendarController } from './calendar.controller.js';
import { authenticate } from '../../core/middleware/auth.middleware.js';
import { validate } from '../../core/middleware/validate.middleware.js';
import {
  connectCalendarSchema,
  syncCalendarSchema,
  connectionIdParamSchema,
  createCalendarEventSchema,
  updateCalendarEventSchema,
  eventIdParamSchema,
  listCalendarEventsSchema,
} from './calendar.validation.js';

export const calendarRouter = Router();

calendarRouter.use(authenticate);

// Calendar connections
calendarRouter.get('/connections', CalendarController.getConnections);
calendarRouter.post('/connect', validate(connectCalendarSchema), CalendarController.connect);
calendarRouter.post('/sync', validate(syncCalendarSchema), CalendarController.sync);
calendarRouter.delete('/connections/:id', validate(connectionIdParamSchema), CalendarController.disconnect);
calendarRouter.delete('/:id', validate(connectionIdParamSchema), CalendarController.disconnect);

// Calendar events CRUD
calendarRouter.get('/events', validate(listCalendarEventsSchema), CalendarController.listEvents);
calendarRouter.post('/events', validate(createCalendarEventSchema), CalendarController.createEvent);
calendarRouter.get('/events/:id', validate(eventIdParamSchema), CalendarController.getEventById);
calendarRouter.put('/events/:id', validate(updateCalendarEventSchema), CalendarController.updateEvent);
calendarRouter.delete('/events/:id', validate(eventIdParamSchema), CalendarController.deleteEvent);
