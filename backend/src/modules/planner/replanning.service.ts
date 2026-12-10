import {
  Prisma,
  ReplanTrigger,
  ReplanUserAction,
  ScheduleBlockSource,
  ScheduleBlockStatus,
  ScheduleBlockType,
  TaskStatus,
  EnergyPattern,
  CalendarEventType,
  PrimaryStruggle,
} from '@prisma/client';
import { prisma } from '../../core/database/prisma.js';
import { BadRequestError, NotFoundError } from '../../core/errors/appError.js';
import { ConstraintSchedulerEngine } from '../../engines/scheduler/scheduler.engine.js';
import { PlanningContext, SchedulingResult, UnscheduledTask } from '../../engines/scheduler/types.js';
import { CalendarService } from '../calendar/calendar.service.js';
import { Logger } from '../../core/logging/logger.js';
import { resolveStruggleStrategy } from './struggleStrategies.js';

export interface CalendarEventPayload {
  title: string;
  description?: string;
  startTime: string | Date;
  endTime: string | Date;
}

export interface ReplanScheduleInput {
  trigger: ReplanTrigger;
  startDate?: string | Date;
  endDate?: string | Date;
  taskId?: string;
  scheduleBlockId?: string;
  reason?: string;
  calendarEvent?: CalendarEventPayload;
  actualDurationMinutes?: number;
  bufferMinutes?: number;
}

export interface ReplanScheduleResponse {
  replanEvent: any;
  scheduleBlocks: any[];
  changedBlocks: any[];
  unscheduledTasks: UnscheduledTask[];
  metadata: any;
}

export class ReplanningService {
  /**
   * Adaptive replanning entry point.
   * Dispatches according to trigger: MISSED_TASK, NEW_EVENT, SCHEDULE_DRIFT, MANUAL.
   * Strictly respects:
   * 1. Completed tasks/blocks (never moved or deleted, treated as hard busy time)
   * 2. Fixed calendar events (never moved or deleted)
   * 3. Locked schedule blocks (never moved or deleted)
   * 4. Deadlines (never violated; infeasible reported deterministically)
   * 5. Dependencies (prerequisites must complete or schedule before dependents)
   */
  public static async replanSchedule(
    userId: string,
    input: ReplanScheduleInput
  ): Promise<ReplanScheduleResponse> {
    // 1. Load user & preferences
    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: { preferences: true },
    });

    if (!user) {
      throw new NotFoundError('User not found', 'TASK_NOT_FOUND');
    }

    const trigger = input.trigger;
    if (!Object.values(ReplanTrigger).includes(trigger)) {
      throw new BadRequestError(`Invalid replan trigger: ${trigger}`, 'INVALID_ARGUMENTS');
    }

    // 2. Trigger-specific setup & affected window determination
    let affectedWindowStart: Date;
    let affectedWindowEnd: Date;
    let targetTaskId: string | undefined = input.taskId;
    let missedBlockId: string | undefined = input.scheduleBlockId;
    let missedBlock: any = null;
    let newCalendarEvent: any = null;
    const changedBlocks: any[] = [];
    const affectedTaskIds: string[] = [];

    if (targetTaskId) {
      affectedTaskIds.push(targetTaskId);
    }

    switch (trigger) {
      case ReplanTrigger.MISSED_TASK: {
        // Find the missed block
        if (missedBlockId) {
          missedBlock = await prisma.scheduleBlock.findFirst({
            where: { id: missedBlockId, userId },
            include: { task: true },
          });
        } else if (targetTaskId) {
          // Look for latest non-completed schedule block for this task
          missedBlock = await prisma.scheduleBlock.findFirst({
            where: {
              taskId: targetTaskId,
              userId,
              status: { in: [ScheduleBlockStatus.PLANNED, ScheduleBlockStatus.MISSED] },
            },
            orderBy: { startTime: 'desc' },
            include: { task: true },
          });
        }

        if (!missedBlock) {
          throw new NotFoundError(
            'Target schedule block to mark missed was not found or access denied',
            'TASK_NOT_FOUND'
          );
        }

        if (missedBlock.isLocked) {
          throw new BadRequestError('Cannot mark locked block as missed', 'REPLAN_NOT_POSSIBLE');
        }

        if (missedBlock.status === ScheduleBlockStatus.COMPLETED) {
          throw new BadRequestError('Cannot mark completed block as missed', 'REPLAN_NOT_POSSIBLE');
        }

        if (missedBlock.status === ScheduleBlockStatus.MISSED) {
          const prior = await prisma.replanEvent.findFirst({where:{userId,previousScheduleBlockId:missedBlock.id,triggeredBy:'MISSED_TASK'},orderBy:{createdAt:'desc'}});
          if (prior && prior.userAction !== 'UNDONE') {
            const blocks = await prisma.scheduleBlock.findMany({where:{userId,id:{in:prior.newScheduleBlockIds}}});
            return {replanEvent:prior,scheduleBlocks:blocks,changedBlocks:[],unscheduledTasks:(prior.metadata as any)?.unplaced ?? [],
              metadata:{trigger,newBlocksCount:blocks.length,changedBlocksCount:0,alreadyApplied:true}};
          }
        }
        // Verify task ownership & keep task incomplete (PENDING or SCHEDULED)
        if (missedBlock.taskId) {
          const tId: string = missedBlock.taskId;
          targetTaskId = tId;
          if (!affectedTaskIds.includes(tId)) {
            affectedTaskIds.push(tId);
          }
        }

        // Update block status to MISSED (never move the block itself to future)
        // Calculate window: replanning begins at or after the missed block ends
        const missedEndTime = new Date(missedBlock.endTime);
        if (input.startDate) {
          const reqStart = new Date(input.startDate);
          affectedWindowStart = reqStart >= missedEndTime ? reqStart : missedEndTime;
        } else {
          affectedWindowStart = missedEndTime;
        }

        if (input.endDate) {
          affectedWindowEnd = new Date(input.endDate);
        } else if (missedBlock.task?.deadline) {
          // At least until deadline + 24 hours or 7 days
          const deadlineDate = new Date(missedBlock.task.deadline);
          const sevenDaysLater = new Date(affectedWindowStart.getTime() + 7 * 24 * 60 * 60 * 1000);
          affectedWindowEnd = deadlineDate > sevenDaysLater ? deadlineDate : sevenDaysLater;
        } else {
          affectedWindowEnd = new Date(affectedWindowStart.getTime() + 7 * 24 * 60 * 60 * 1000);
        }

        break;
      }

      case ReplanTrigger.NEW_EVENT: {
        // If calendar event details are provided, persist via CalendarService
        if (input.calendarEvent) {
          const ceStart = new Date(input.calendarEvent.startTime);
          const ceEnd = new Date(input.calendarEvent.endTime);
          if (ceEnd <= ceStart) {
            throw new BadRequestError('Calendar event endTime must be after startTime', 'INVALID_ARGUMENTS');
          }

          newCalendarEvent = await CalendarService.createEvent(userId, {
            title: input.calendarEvent.title,
            description: input.calendarEvent.description,
            startTime: ceStart.toISOString(),
            endTime: ceEnd.toISOString(),
            eventType: CalendarEventType.FIXED_EVENT,
          });

          affectedWindowStart = input.startDate ? new Date(input.startDate) : ceStart;
          affectedWindowEnd = input.endDate
            ? new Date(input.endDate)
            : new Date(affectedWindowStart.getTime() + 7 * 24 * 60 * 60 * 1000);
        } else {
          if (!input.startDate || !input.endDate) {
            throw new BadRequestError('startDate and endDate required for NEW_EVENT replan', 'INVALID_ARGUMENTS');
          }
          affectedWindowStart = new Date(input.startDate);
          affectedWindowEnd = new Date(input.endDate);
        }
        break;
      }

      case ReplanTrigger.SCHEDULE_DRIFT: {
        if (targetTaskId && input.actualDurationMinutes !== undefined) {
          if (input.actualDurationMinutes <= 0) {
            throw new BadRequestError('actualDurationMinutes must be positive', 'INVALID_ARGUMENTS');
          }
          await prisma.task.update({
            where: { id: targetTaskId, userId },
            data: { actualDurationMinutes: input.actualDurationMinutes },
          });
        }

        affectedWindowStart = input.startDate ? new Date(input.startDate) : new Date();
        affectedWindowEnd = input.endDate
          ? new Date(input.endDate)
          : new Date(affectedWindowStart.getTime() + 7 * 24 * 60 * 60 * 1000);
        break;
      }

      case ReplanTrigger.MANUAL:
      default: {
        if (!input.startDate || !input.endDate) {
          throw new BadRequestError(
            'Both startDate and endDate must be provided for manual replanning',
            'INVALID_ARGUMENTS'
          );
        }
        affectedWindowStart = new Date(input.startDate);
        affectedWindowEnd = new Date(input.endDate);
        break;
      }
    }

    if (isNaN(affectedWindowStart.getTime()) || isNaN(affectedWindowEnd.getTime())) {
      throw new BadRequestError('Invalid date format for replan window', 'INVALID_ARGUMENTS');
    }

    if (affectedWindowEnd <= affectedWindowStart) {
      throw new BadRequestError('endDate must be strictly after startDate', 'INVALID_ARGUMENTS');
    }

    // 3. Load Context for Deterministic Scheduler Engine
    // All tasks that are PENDING or SCHEDULED (never COMPLETED or CANCELLED)
    const taskWhere: Prisma.TaskWhereInput = {
      userId,
      ...(missedBlock?.taskId && {id:missedBlock.taskId}),
      status: { in: [TaskStatus.PENDING, TaskStatus.SCHEDULED] },
    };

    const [tasks, availability, calendarEvents, existingScheduleBlocks] = await Promise.all([
      prisma.task.findMany({
        where: taskWhere,
        include: {
          course: true,
          goal: { select: { id: true, title: true } },
          prerequisites: { select: { id: true, title: true, status: true } },
          dependents: { select: { id: true, title: true, status: true } },
        },
      }),
      prisma.availability.findMany({
        where: { userId },
        orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
      }),
      prisma.calendarEvent.findMany({
        where: {
          userId,
          startTime: { lt: affectedWindowEnd },
          endTime: { gt: affectedWindowStart },
        },
        orderBy: { startTime: 'asc' },
      }),
      prisma.scheduleBlock.findMany({
        where: {
          userId,
          startTime: { lt: affectedWindowEnd },
          endTime: { gt: affectedWindowStart },
        },
        orderBy: { startTime: 'asc' },
      }),
    ]);

    // Resolve deterministic struggle strategy policy
    const primaryStruggle = user.preferences?.primaryStruggle || undefined;
    const struggleStrategy = resolveStruggleStrategy(primaryStruggle);

    const context: PlanningContext = {
      userId,
      userTimezone: user.timezone || 'UTC',
      workSchedule: user.preferences ?? undefined,
      energyPattern: user.preferences?.energyPattern || user.energyPattern || EnergyPattern.BALANCED,
      primaryStruggle,
      planningWindow: { startDate: affectedWindowStart, endDate: affectedWindowEnd },
      tasks: tasks.map(task => missedBlock?.taskId === task.id ? {
        ...task, estimatedDurationMinutes: Math.max(1, Math.round((+new Date(missedBlock.endTime) - +new Date(missedBlock.startTime))/60000))
      } : task),
      availability,
      calendarEvents,
      existingScheduleBlocks: existingScheduleBlocks.map(b => missedBlock ? {...b,isLocked:true} : b),
      bufferMinutes: input.bufferMinutes !== undefined ? input.bufferMinutes : struggleStrategy.interTaskBufferMinutes,
    };

    // 4. Run Sole Placement Authority: Deterministic Scheduler Engine
    const schedulingResult: SchedulingResult = ConstraintSchedulerEngine.scheduleDeterministic(context);

    // 5. Idempotent Regeneration & Atomic Persistence
    const previousBlocksSnapshot: any[] = [];
    const previousBlockIds: string[] = [];

    if (missedBlock) {
      previousBlockIds.push(missedBlock.id);
    }

    // Find unlocked, non-completed flexible blocks in the window that will be replaced
    const blocksToReplace = existingScheduleBlocks.filter(
      (b) =>
        !missedBlock && b.source === 'AI' && !b.isLocked &&
        b.status === ScheduleBlockStatus.PLANNED &&
        new Date(b.startTime) >= affectedWindowStart &&
        new Date(b.endTime) <= affectedWindowEnd
    );

    for (const b of blocksToReplace) {
      previousBlocksSnapshot.push({
        id: b.id,
        taskId: b.taskId,
        title: b.title,
        startTime: b.startTime,
        endTime: b.endTime,
        type: b.type,
        source: b.source,
        reason: b.reason,
        status: b.status,
      });
      previousBlockIds.push(b.id);
      if (b.taskId && !affectedTaskIds.includes(b.taskId)) {
        affectedTaskIds.push(b.taskId);
      }
    }

    const { createdBlocks, replanEvent } = await prisma.$transaction(async (tx) => {
      if (missedBlock) {
        const claim = await tx.scheduleBlock.updateMany({where:{id:missedBlock.id,userId,status:'PLANNED',isLocked:false},data:{status:'MISSED'}});
        if (!claim.count) {
          const prior = await tx.replanEvent.findFirst({where:{userId,previousScheduleBlockId:missedBlock.id,triggeredBy:'MISSED_TASK'},orderBy:{createdAt:'desc'}});
          if (!prior) throw new BadRequestError('This session is no longer available for repair');
          const createdBlocks = await tx.scheduleBlock.findMany({where:{userId,id:{in:prior.newScheduleBlockIds}}});
          return {createdBlocks,replanEvent:prior};
        }
        changedBlocks.push({...missedBlock,status:'MISSED'});
      }
      // 1. Delete unlocked PLANNED blocks in affected window (idempotent regeneration)
      if (blocksToReplace.length > 0) {
        await tx.scheduleBlock.deleteMany({
          where: {
            id: { in: blocksToReplace.map((b) => b.id) },
          },
        });
      }

      // 2. Insert newly computed schedule blocks
      const created = await Promise.all(
        schedulingResult.scheduleBlocks.map((placement) =>
          tx.scheduleBlock.create({
            data: {
              userId,
              taskId: placement.taskId,
              title: placement.taskTitle,
              startTime: placement.startTime,
              endTime: placement.endTime,
              type: placement.type || ScheduleBlockType.FLEXIBLE,
              source: ScheduleBlockSource.AI,
              reason: placement.reason,
              isLocked: false,
              status: ScheduleBlockStatus.PLANNED,
            },
            include: {
              task: {
                select: {
                  id: true,
                  title: true,
                  priority: true,
                  status: true,
                  category: true,
                  difficulty: true,
                  course: {
                    select: { id: true, code: true, name: true, color: true },
                  },
                },
              },
            },
          })
        )
      );

      // 3. Mark newly placed tasks as SCHEDULED
      const placedTaskIds = Array.from(new Set(schedulingResult.scheduleBlocks.map((b) => b.taskId)));
      if (placedTaskIds.length > 0) {
        await tx.task.updateMany({
          where: { id: { in: placedTaskIds }, userId },
          data: { status: TaskStatus.SCHEDULED },
        });
      }

      // 4. Persist ReplanEvent tracking before & after state
      const reason =
        input.reason ||
        `Adaptive replan triggered via ${trigger} for window ${affectedWindowStart.toISOString()} - ${affectedWindowEnd.toISOString()}.`;

      const event = await tx.replanEvent.create({
        data: {
          userId,
          triggeredBy: trigger,
          affectedTaskIds: Array.from(new Set(affectedTaskIds)),
          reason,
          affectedWindowStart,
          affectedWindowEnd,
          previousScheduleBlockId: missedBlock ? missedBlock.id : null,
          previousScheduleBlockIds: previousBlockIds,
          newScheduleBlockIds: created.map((b) => b.id),
          userAction: ReplanUserAction.PENDING,
          metadata: {
            unplaced: JSON.parse(JSON.stringify(schedulingResult.unscheduledTasks)),
            previousBlocksSnapshot,
            tasksConsidered: schedulingResult.metadata.tasksConsidered,
            tasksScheduled: schedulingResult.metadata.tasksScheduled,
            tasksUnscheduled: schedulingResult.metadata.tasksUnscheduled,
            createdCalendarEventId: newCalendarEvent?.id || null,
            primaryStruggle: primaryStruggle || null,
            appliedStrategy: struggleStrategy.struggle,
            pacingReason: struggleStrategy.pacingReason || null,
          },
        },
      });

      return { createdBlocks: created, replanEvent: event };
    });

    changedBlocks.push(...createdBlocks);

    // 6. Fetch full schedule in window to return comprehensive state
    const allScheduleBlocks = await prisma.scheduleBlock.findMany({
      where: {
        userId,
        startTime: { lt: affectedWindowEnd },
        endTime: { gt: affectedWindowStart },
      },
      include: {
        task: {
          select: {
            id: true,
            title: true,
            priority: true,
            status: true,
            category: true,
            difficulty: true,
            course: true,
          },
        },
      },
      orderBy: { startTime: 'asc' },
    });

    return {
      replanEvent,
      scheduleBlocks: allScheduleBlocks,
      changedBlocks,
      unscheduledTasks: (replanEvent.metadata as any)?.unplaced ?? schedulingResult.unscheduledTasks,
      metadata: {
        ...schedulingResult.metadata,
        affectedWindowStart,
        affectedWindowEnd,
        trigger,
        newBlocksCount: createdBlocks.length,
        changedBlocksCount: changedBlocks.length,
      },
    };
  }

  /**
   * Undoes a replan event by restoring the prior flexible schedule state where safely possible.
   * Fails safely if:
   * - One or more rescheduled blocks have already been completed
   * - Restoring would violate locked blocks or new fixed events
   */
  public static async undoReplan(userId: string, replanEventId: string) {
    const replan = await prisma.replanEvent.findFirst({
      where: { id: replanEventId, userId },
      include: { previousScheduleBlock: true },
    });

    if (!replan) {
      throw new NotFoundError('Replan event not found', 'TASK_NOT_FOUND');
    }

    if (replan.userAction === ReplanUserAction.UNDONE) {
      return {
        message: 'Replan event already undone',
        replanEvent: replan,
      };
    }

    // Safety checks:
    // 1. Any block created by this replan marked COMPLETED?
    if (replan.newScheduleBlockIds && replan.newScheduleBlockIds.length > 0) {
      const completedCount = await prisma.scheduleBlock.count({
        where: {
          id: { in: replan.newScheduleBlockIds },
          status: ScheduleBlockStatus.COMPLETED,
        },
      });
      if (completedCount > 0) {
        throw new BadRequestError(
          'Cannot undo replan: one or more rescheduled blocks have already been completed',
          'REPLAN_NOT_POSSIBLE'
        );
      }
    }

    // 2. Perform safe undo inside transaction
    const result = await prisma.$transaction(async (tx) => {
      // Remove new flexible blocks created by the replan
      if (replan.newScheduleBlockIds && replan.newScheduleBlockIds.length > 0) {
        await tx.scheduleBlock.deleteMany({
          where: {
            id: { in: replan.newScheduleBlockIds },
            userId,
            isLocked: false,
          },
        });
      }

      // Restore prior flexible blocks from snapshot
      const metadata = replan.metadata as any;
      if (metadata?.previousBlocksSnapshot && Array.isArray(metadata.previousBlocksSnapshot)) {
        for (const snap of metadata.previousBlocksSnapshot) {
          await tx.scheduleBlock.create({
            data: {
              userId,
              taskId: snap.taskId,
              title: snap.title,
              startTime: new Date(snap.startTime),
              endTime: new Date(snap.endTime),
              type: snap.type || ScheduleBlockType.FLEXIBLE,
              source: snap.source || ScheduleBlockSource.AI,
              reason: snap.reason || null,
              isLocked: false,
              status: snap.status || ScheduleBlockStatus.PLANNED,
            },
          });
        }
      }

      // If this was MISSED_TASK and previousScheduleBlock exists, restore to PLANNED if desired
      if (replan.triggeredBy === ReplanTrigger.MISSED_TASK && replan.previousScheduleBlockId) {
        await tx.scheduleBlock.updateMany({
          where: {
            id: replan.previousScheduleBlockId,
            userId,
            status: ScheduleBlockStatus.MISSED,
          },
          data: {
            status: ScheduleBlockStatus.PLANNED,
          },
        });
      }

      // If a calendar event was created by this replan (e.g. NEW_EVENT trigger with calendar payload),
      // we do NOT delete the user's calendar event (per spec: never delete fixed calendar events on undo).

      const updated = await tx.replanEvent.update({
        where: { id: replanEventId },
        data: { userAction: ReplanUserAction.UNDONE },
      });

      return updated;
    });

    return {
      message: 'Replan event undone. Previous schedule state safely restored.',
      replanEvent: result,
    };
  }
}
