import {
  CalendarProvider,
  CalendarSyncStatus,
  CalendarEventType,
  ScheduleBlockType,
  ScheduleBlockSource,
  ReplanTrigger,
  ReplanUserAction,
  Prisma,
} from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { AppError, BadRequestError, NotFoundError } from '../../core/errors/appError.js';
import {
  ConnectCalendarInput,
  SyncCalendarInput,
  CreateCalendarEventInput,
  UpdateCalendarEventInput,
  ListCalendarEventsQuery,
} from './calendar.validation.js';

export class CalendarService {
  public static async getConnections(userId: string) {
    return prisma.calendarConnection.findMany({
      where: { userId },
      select: {
        id: true,
        provider: true,
        externalCalendarId: true,
        syncStatus: true,
        lastSyncedAt: true,
        createdAt: true,
        updatedAt: true,
      },
    });
  }

  private static assertMockCalendarAllowed(): void {
    const isExplicitDevMock =
      process.env.NODE_ENV === 'development' && process.env.ENABLE_MOCK_CALENDAR === 'true';
    if (!isExplicitDevMock) {
      throw new AppError(
        'External calendar OAuth integration is not implemented for production. Manage local events via /calendar/events.',
        501,
        'CALENDAR_OAUTH_NOT_IMPLEMENTED'
      );
    }
  }

  public static async connectCalendar(userId: string, input: ConnectCalendarInput) {
    this.assertMockCalendarAllowed();

    // Simulated development-only placeholder markers; never persist real OAuth tokens from this stub.
    const connection = await prisma.calendarConnection.create({
      data: {
        userId,
        provider: input.provider,
        accessToken: '__DEV_SIMULATED_OAUTH_TOKEN__',
        refreshToken: '__DEV_SIMULATED_REFRESH_TOKEN__',
        externalCalendarId: input.externalCalendarId || 'primary',
        syncStatus: CalendarSyncStatus.CONNECTED,
        lastSyncedAt: new Date(),
      },
    });

    return {
      simulated: true,
      message: `Simulated ${input.provider} calendar connection created for development (OAuth not active).`,
      connection: {
        id: connection.id,
        provider: connection.provider,
        syncStatus: connection.syncStatus,
        lastSyncedAt: connection.lastSyncedAt,
      },
    };
  }

  public static async syncCalendar(userId: string, input?: SyncCalendarInput) {
    this.assertMockCalendarAllowed();

    const connections = await prisma.calendarConnection.findMany({
      where: {
        userId,
        ...(input?.connectionId && { id: input.connectionId }),
        syncStatus: CalendarSyncStatus.CONNECTED,
      },
    });

    if (connections.length === 0) {
      throw new NotFoundError('No active calendar connections found to sync');
    }

    const days = input?.days || 14;
    const now = new Date();
    const syncedEvents: any[] = [];

    // Create realistic mock calendar external events for the next few days
    for (let i = 1; i <= Math.min(days, 5); i++) {
      const eventDate = new Date(now);
      eventDate.setDate(eventDate.getDate() + i);

      // Add a 10:00 - 11:00 AM external team meeting block
      const start = new Date(eventDate);
      start.setHours(10, 0, 0, 0);
      const end = new Date(eventDate);
      end.setHours(11, 0, 0, 0);

      // Check if external block already exists
      const existing = await prisma.scheduleBlock.findFirst({
        where: {
          userId,
          startTime: start,
          endTime: end,
          type: ScheduleBlockType.EXTERNAL,
        },
      });

      if (!existing) {
        const block = await prisma.scheduleBlock.create({
          data: {
            userId,
            title: `Team Standup & Sync (${connections[0]!.provider})`,
            startTime: start,
            endTime: end,
            type: ScheduleBlockType.EXTERNAL,
            source: ScheduleBlockSource.CALENDAR_SYNC,
            isLocked: true,
          },
        });
        syncedEvents.push(block);

        // Check if this new external event collided with any flexible AI/user task blocks
        const collidedBlocks = await prisma.scheduleBlock.findMany({
          where: {
            userId,
            id: { not: block.id },
            type: { not: ScheduleBlockType.EXTERNAL },
            startTime: { lt: end },
            endTime: { gt: start },
          },
          include: { task: true },
        });

        if (collidedBlocks.length > 0) {
          await prisma.replanEvent.create({
            data: {
              userId,
              triggeredBy: ReplanTrigger.NEW_EVENT,
              affectedTaskIds: collidedBlocks.map((c) => c.taskId).filter(Boolean) as string[],
              reason: `New external calendar event "${block.title}" conflicted with ${collidedBlocks.length} scheduled task(s). Re-planning suggested.`,
              previousScheduleBlockId: collidedBlocks[0]?.id,
              userAction: ReplanUserAction.PENDING,
            },
          });
        }
      }
    }

    // Update lastSyncedAt on connections
    await prisma.calendarConnection.updateMany({
      where: {
        id: { in: connections.map((c) => c.id) },
      },
      data: {
        lastSyncedAt: new Date(),
        syncStatus: CalendarSyncStatus.CONNECTED,
      },
    });

    return {
      simulated: true,
      message: `Simulated calendar sync completed across ${connections.length} connection(s) (development stub).`,
      syncedExternalEventsCount: syncedEvents.length,
      syncedEvents,
    };
  }

  public static async disconnectCalendar(userId: string, connectionId: string) {
    const connection = await prisma.calendarConnection.findFirst({
      where: { id: connectionId, userId },
    });

    if (!connection) {
      throw new NotFoundError('Calendar connection not found');
    }

    await prisma.calendarConnection.delete({
      where: { id: connectionId },
    });

    return {
      message: 'Calendar disconnected successfully',
      disconnectedId: connectionId,
    };
  }

  public static async listEvents(userId: string, query?: ListCalendarEventsQuery) {
    const where: Prisma.CalendarEventWhereInput = {
      userId,
      ...(query?.eventType && { eventType: query.eventType }),
      ...(query?.startDate && {endTime:{gt:new Date(query.startDate)}}),
      ...(query?.endDate && {startTime:{lte:new Date(query.endDate)}}),
    };

    return prisma.calendarEvent.findMany({
      where,
      orderBy: { startTime: 'asc' },
    });
  }

  public static async getEventById(userId: string, eventId: string) {
    const event = await prisma.calendarEvent.findFirst({
      where: { id: eventId, userId },
    });

    if (!event) {
      throw new NotFoundError('Calendar event not found');
    }

    return event;
  }

  public static async createEvent(userId: string, input: CreateCalendarEventInput) {
    const startTime = new Date(input.startTime);
    const endTime = new Date(input.endTime);

    if (endTime <= startTime) {
      throw new BadRequestError('endTime must be strictly after startTime');
    }

    return prisma.calendarEvent.create({
      data: {
        userId,
        title: input.title.trim(),
        description: input.description?.trim() || null,
        startTime,
        endTime,
        eventType: input.eventType || CalendarEventType.FIXED_EVENT,
      },
    });
  }

  public static async updateEvent(userId: string, eventId: string, input: UpdateCalendarEventInput) {
    const existing = await this.getEventById(userId, eventId);

    const startTime = input.startTime ? new Date(input.startTime) : existing.startTime;
    const endTime = input.endTime ? new Date(input.endTime) : existing.endTime;

    if (endTime <= startTime) {
      throw new BadRequestError('endTime must be strictly after startTime');
    }

    return prisma.calendarEvent.update({
      where: { id: eventId },
      data: {
        ...(input.title !== undefined && { title: input.title.trim() }),
        ...(input.description !== undefined && {
          description: input.description ? input.description.trim() : null,
        }),
        ...(input.startTime !== undefined && { startTime }),
        ...(input.endTime !== undefined && { endTime }),
        ...(input.eventType !== undefined && { eventType: input.eventType }),
      },
    });
  }

  public static async deleteEvent(userId: string, eventId: string) {
    await this.getEventById(userId, eventId);

    const deleted = await prisma.calendarEvent.delete({
      where: { id: eventId },
    });

    return {
      message: 'Calendar event deleted successfully',
      deletedEventId: deleted.id,
    };
  }
}
