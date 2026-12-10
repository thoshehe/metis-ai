import crypto from 'crypto';
import { prisma, withProposalTransaction } from '../../core/database/prisma.js';
import { BadRequestError, NotFoundError, UnauthorizedError, AppError } from '../../core/errors/appError.js';
import { TasksService } from '../tasks/tasks.service.js';
import { GoalsService } from '../goals/goals.service.js';
import { ScheduleService } from '../schedule/schedule.service.js';
import { AssistantMemoryService } from './assistant.memory.js';
import { Logger } from '../../core/logging/logger.js';
import { ProposalStatus, TaskPriority, TaskType, TaskStatus, GoalStatus, ReplanTrigger } from '@prisma/client';
import { ReplanningService } from '../planner/replanning.service.js';

export type PermittedActionType =
  | 'CREATE_TASK'
  | 'UPDATE_TASK'
  | 'COMPLETE_TASK'
  | 'DELETE_TASK'
  | 'CREATE_GOAL'
  | 'UPDATE_GOAL'
  | 'DELETE_GOAL'
  | 'GENERATE_SCHEDULE'
  | 'REPLAN_SCHEDULE'
  | 'REMEMBER_PREFERENCE'
  | 'FORGET_MEMORY';

export const PERMITTED_ACTION_TYPES: PermittedActionType[] = [
  'CREATE_TASK',
  'UPDATE_TASK',
  'COMPLETE_TASK',
  'DELETE_TASK',
  'CREATE_GOAL',
  'UPDATE_GOAL',
  'DELETE_GOAL',
  'GENERATE_SCHEDULE',
  'REPLAN_SCHEDULE',
  'REMEMBER_PREFERENCE',
  'FORGET_MEMORY',
];

export interface ProposedAction {
  type: PermittedActionType;
  target?: {
    id?: string;
    taskId?: string;
    goalId?: string;
    key?: string;
    title?: string;
  };
  data?: Record<string, any>;
  displaySummary: {
    operation: 'CREATE' | 'UPDATE' | 'DELETE' | 'COMPLETE' | 'SCHEDULE' | 'MEMORY';
    entityType: 'TASK' | 'GOAL' | 'SCHEDULE' | 'MEMORY';
    title: string;
    details?: Record<string, any>;
  };
}

export interface ActionResult {
  status: 'SUCCESS' | 'FAILED';
  actionType: PermittedActionType;
  title: string;
  targetId?: string;
  details?: Record<string, any>;
  error?: string;
}

// In-memory rate limiting sliding window (max 15 proposals per 10 minutes per user)
const proposalVelocityTracker = new Map<string, number[]>();
const PROPOSAL_RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const PROPOSAL_MAX_VELOCITY = 15;

export class AssistantProposalService {
  /**
   * Validates velocity of proposal generation per authenticated user.
   */
  private static checkProposalRateLimit(userId: string): void {
    const now = Date.now();
    const timestamps = proposalVelocityTracker.get(userId) || [];
    const recent = timestamps.filter((t) => now - t < PROPOSAL_RATE_LIMIT_WINDOW_MS);

    if (recent.length >= PROPOSAL_MAX_VELOCITY) {
      Logger.warn(`[AssistantProposalService] Rate limit exceeded for user ${userId} (${recent.length} proposals in window)`);
      throw new AppError(
        'Too many action proposals created in a short window. Please wait a few minutes before proposing more changes.',
        429,
        'RATE_LIMIT_EXCEEDED'
      );
    }

    recent.push(now);
    proposalVelocityTracker.set(userId, recent);
  }

  public static normalizeTaskType(input?: any): TaskType | undefined {
    if (!input || typeof input !== 'string') return undefined;
    const s = input.trim().toUpperCase();
    const map: Record<string, TaskType> = {
      EXAM: TaskType.EXAM,
      TEST: TaskType.EXAM,
      FINAL_EXAM: TaskType.EXAM,
      MIDTERM: TaskType.EXAM,
      STUDY: TaskType.STUDY,
      PRACTICE: TaskType.PRACTICE,
      READING: TaskType.READING,
      FLASHCARDS: TaskType.FLASHCARDS,
      FLASHCARD: TaskType.FLASHCARDS,
      ASSIGNMENT: TaskType.ASSIGNMENT,
      REVISION: TaskType.REVISION,
      GENERAL: TaskType.GENERAL,
    };
    return map[s] || undefined;
  }

  public static normalizeDuration(input?: any): number | undefined {
    if (typeof input === 'number' && !isNaN(input) && input > 0) return Math.round(input);
    if (typeof input !== 'string') return undefined;
    const s = input.trim().toLowerCase();
    if (s.includes('half an hour') || s.includes('half hour')) return 30;
    const hourMatch = s.match(/^(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h)$/);
    if (hourMatch) return Math.round(parseFloat(hourMatch[1]) * 60);
    const minMatch = s.match(/^(\d+)\s*(?:minutes?|mins?|m)$/);
    if (minMatch) return parseInt(minMatch[1], 10);
    const num = parseInt(s, 10);
    if (!isNaN(num) && num > 0) return num;
    return undefined;
  }

  /**
   * Normalizes raw LLM-proposed actions and enriches with structured display summary.
   */
  public static normalizeAction(rawAction: any): ProposedAction {
    const type = rawAction.type as PermittedActionType;
    if (!PERMITTED_ACTION_TYPES.includes(type)) {
      throw new BadRequestError(`Action type '${rawAction.type}' is not permitted in ZeitPlan CRUD scope.`);
    }

    // Flexible normalization: hoist flat properties (e.g. action.taskId, action.priority) into target and data
    const target: Record<string, any> = { ...(rawAction.target || {}) };
    if (rawAction.taskId && !target.taskId) target.taskId = rawAction.taskId;
    if (rawAction.id && !target.id) target.id = rawAction.id;
    if (rawAction.goalId && !target.goalId) target.goalId = rawAction.goalId;
    if (rawAction.key && !target.key) target.key = rawAction.key;

    const data: Record<string, any> = { ...(rawAction.data || {}) };
    for (const [k, v] of Object.entries(rawAction)) {
      if (['type', 'target', 'data', 'taskId', 'goalId', 'id', 'key', 'displaySummary'].includes(k)) continue;
      if (data[k] === undefined) data[k] = v;
    }

    let operation: ProposedAction['displaySummary']['operation'] = 'UPDATE';
    let entityType: ProposedAction['displaySummary']['entityType'] = 'TASK';
    let title = data.title || target.title || rawAction.title || 'Item';
    const details: Record<string, any> = {};

    switch (type) {
      case 'CREATE_TASK':
        operation = 'CREATE';
        entityType = 'TASK';
        if (!data.title || typeof data.title !== 'string' || data.title.trim().length === 0) {
          throw new BadRequestError('Task title is required to create a task proposal. Ask the user for the task or assignment title.');
        }
        title = data.title.trim();
        if (data.taskType) {
          const normType = this.normalizeTaskType(data.taskType);
          if (normType) {
            data.taskType = normType;
            details.taskType = normType;
          } else {
            details.taskType = data.taskType;
          }
        }
        if (data.estimatedDurationMinutes !== undefined) {
          const normDur = this.normalizeDuration(data.estimatedDurationMinutes);
          if (normDur) {
            data.estimatedDurationMinutes = normDur;
            details.estimatedDurationMinutes = normDur;
          } else {
            details.estimatedDurationMinutes = data.estimatedDurationMinutes;
          }
        }
        if (data.priority) details.priority = data.priority;
        if (data.dueDate) details.dueDate = data.dueDate;
        break;

      case 'UPDATE_TASK':
        operation = 'UPDATE';
        entityType = 'TASK';
        title = target.title || data.title || 'Existing Task';
        if (data.taskType) {
          const normType = this.normalizeTaskType(data.taskType);
          if (normType) {
            data.taskType = normType;
            details.taskType = normType;
          } else {
            details.taskType = data.taskType;
          }
        }
        if (data.estimatedDurationMinutes !== undefined) {
          const normDur = this.normalizeDuration(data.estimatedDurationMinutes);
          if (normDur) {
            data.estimatedDurationMinutes = normDur;
            details.estimatedDurationMinutes = normDur;
          } else {
            details.estimatedDurationMinutes = data.estimatedDurationMinutes;
          }
        }
        if (data.priority) details.priority = data.priority;
        if (data.dueDate) details.dueDate = data.dueDate;
        if (data.status) details.status = data.status;
        break;

      case 'COMPLETE_TASK':
        operation = 'COMPLETE';
        entityType = 'TASK';
        title = target.title || data.title || 'Task';
        if (data.actualDurationMinutes) details.actualDurationMinutes = data.actualDurationMinutes;
        break;

      case 'DELETE_TASK':
        operation = 'DELETE';
        entityType = 'TASK';
        title = target.title || data.title || 'Task';
        break;

      case 'CREATE_GOAL':
        operation = 'CREATE';
        entityType = 'GOAL';
        if (!data.title || typeof data.title !== 'string' || data.title.trim().length === 0) {
          throw new BadRequestError('Goal title is required to create a goal proposal. Ask the user for the goal title.');
        }
        title = data.title.trim();
        if (data.targetDate) details.targetDate = data.targetDate;
        break;

      case 'UPDATE_GOAL':
        operation = 'UPDATE';
        entityType = 'GOAL';
        title = target.title || data.title || 'Goal';
        if (data.status) details.status = data.status;
        if (data.targetDate) details.targetDate = data.targetDate;
        break;

      case 'DELETE_GOAL':
        operation = 'DELETE';
        entityType = 'GOAL';
        title = target.title || data.title || 'Goal';
        break;

      case 'GENERATE_SCHEDULE':
        operation = 'SCHEDULE';
        entityType = 'SCHEDULE';
        title = 'Generate Optimized Schedule';
        if (data.days) details.days = data.days;
        break;

      case 'REPLAN_SCHEDULE':
        operation = 'SCHEDULE';
        entityType = 'SCHEDULE';
        title = 'Replan Schedule';
        if (data.reason) details.reason = data.reason;
        break;

      case 'REMEMBER_PREFERENCE':
        operation = 'MEMORY';
        entityType = 'MEMORY';
        title = `Remember: ${data.key || 'Preference'}`;
        details.value = data.value;
        break;

      case 'FORGET_MEMORY':
        operation = 'MEMORY';
        entityType = 'MEMORY';
        title = `Forget: ${target.key || data.key || 'Preference'}`;
        break;
    }

    return {
      type,
      target: Object.keys(target).length > 0 ? target : undefined,
      data: Object.keys(data).length > 0 ? data : undefined,
      displaySummary: {
        operation,
        entityType,
        title,
        details: Object.keys(details).length > 0 ? details : undefined,
      },
    };
  }

  /**
   * Creates a new server-stored ActionProposal with single-use confirmation token.
   * Cancels any prior PENDING proposal for this user.
   */
  public static async createProposal(
    userId: string,
    sessionId: string | undefined,
    rawActions: any[]
  ) {
    const prefs = await prisma.userPreferences.findUnique({where:{userId}});
    if (prefs?.autonomyLevel === 'MANUAL') throw new BadRequestError('Manual mode provides analysis only');
    if (sessionId && !await prisma.chatSession.findFirst({where:{id:sessionId,userId}})) throw new NotFoundError('Session not found');
    this.checkProposalRateLimit(userId);

    if (!Array.isArray(rawActions) || rawActions.length === 0) {
      throw new BadRequestError('Proposal must contain at least one valid action.');
    }

    const normalizedActions: ProposedAction[] = rawActions.map((a) => this.normalizeAction(a));

    // Section 25: Only one PENDING proposal may exist per user at a time.
    // Supersede any existing PENDING proposals.
    const confirmationToken = `cft_${crypto.randomBytes(24).toString('hex')}`;
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000);
    const { proposal, supersededCount } = await prisma.$transaction(async tx => {
      // Serialize competing proposals for one account, including its first proposal.
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${userId}))`;
      if (sessionId && !await tx.chatSession.findFirst({ where: { id: sessionId, userId } })) {
        throw new NotFoundError('Conversation not found');
      }
      const replaced = await tx.actionProposal.updateMany({
        where: { userId, status: ProposalStatus.PENDING },
        data: { status: ProposalStatus.CANCELLED, cancelReason: 'SYSTEM_SUPERSEDED' },
      });
      const proposal = await tx.actionProposal.create({
        data: { userId, sessionId, confirmationToken, status: ProposalStatus.PENDING, actions: normalizedActions as any, expiresAt },
      });
      return { proposal, supersededCount: replaced.count };
    });

    Logger.info(`[AssistantProposalService] Created proposal ${proposal.id} with ${normalizedActions.length} action(s) for user ${userId}`);

    return {
      proposal,
      supersededCount,
      hasDeletions: normalizedActions.some((a) => a.type === 'DELETE_TASK' || a.type === 'DELETE_GOAL' || a.type === 'FORGET_MEMORY'),
      actions: normalizedActions,
      confirmationToken,
      expiresAt: expiresAt.toISOString(),
    };
  }

  /**
   * Retrieves a proposal by ID and ensures user ownership.
   */
  public static async getProposalById(userId: string, proposalId: string) {
    const proposal = await prisma.actionProposal.findUnique({
      where: { id: proposalId },
    });

    if (!proposal) {
      throw new NotFoundError('Proposal not found');
    }

    if (proposal.userId !== userId) {
      throw new UnauthorizedError('Access denied to this proposal');
    }

    return proposal;
  }

  /**
   * User confirms an ActionProposal.
   * Enforces token matching, expiration, single-execution, and sequential best-effort execution.
   */
  public static async confirmProposal(
    userId: string,
    proposalId: string,
    confirmationToken: string,
    onProgress?: (step: { status: 'EXECUTING' | 'SUCCESS' | 'FAILED'; actionType: string; title: string; message: string }) => void
  ) {
    const proposal = await this.getProposalById(userId, proposalId);

    // Token validation: single-use, server-issued
    if (proposal.confirmationToken !== confirmationToken) {
      throw new BadRequestError('Invalid or mismatched confirmation token.');
    }

    // Idempotency: If already confirmed or executing, return existing state safely
    if (proposal.status === ProposalStatus.CONFIRMED) {
      return {
        proposal,
        results: (proposal.results as any[]) || [],
        alreadyExecuted: true,
        summary: this.synthesizeSummary(proposal.actions as any, (proposal.results as any[]) || []),
      };
    }

    if (proposal.status === ProposalStatus.EXECUTING) {
      return {
        proposal,
        results: (proposal.results as any[]) || [],
        alreadyExecuted: true,
        summary: 'Action is currently executing in workspace.',
      };
    }

    // Ensure status is PENDING
    if (proposal.status !== ProposalStatus.PENDING) {
      throw new BadRequestError(`Cannot confirm proposal because its status is ${proposal.status.toLowerCase()}.`);
    }

    // Expiration check
    if (new Date() > proposal.expiresAt) {
      await prisma.actionProposal.updateMany({
        where: { id: proposalId, userId, status: ProposalStatus.PENDING },
        data: { status: ProposalStatus.EXPIRED, cancelReason: 'EXPIRED' },
      });
      throw new BadRequestError('This action proposal has expired (10-minute limit). Please request the change again.');
    }

    const outcome = await withProposalTransaction(async tx => {
      const prefs = await prisma.userPreferences.findUnique({where:{userId}});
      if (prefs?.autonomyLevel === 'MANUAL') throw new BadRequestError('Manual mode provides analysis only');
      // Atomic conditional status update from PENDING to EXECUTING.
      // Guarantees only one concurrent request executes the actions.
      const lockResult = await prisma.actionProposal.updateMany({
        where: {
          id: proposalId,
          userId,
          status: ProposalStatus.PENDING,
          expiresAt: { gt: new Date() },
        },
        data: { status: ProposalStatus.EXECUTING },
      });

      if (lockResult.count === 0) {
        const fresh = await this.getProposalById(userId, proposalId);
        if (fresh.status === ProposalStatus.CONFIRMED || fresh.status === ProposalStatus.EXECUTING) {
          return {
            proposal: fresh,
            results: (fresh.results as any[]) || [],
            alreadyExecuted: true,
            summary:
              fresh.status === ProposalStatus.CONFIRMED
                ? this.synthesizeSummary(fresh.actions as any, (fresh.results as any[]) || [])
                : 'Action is currently executing in workspace.',
          };
        }
        throw new BadRequestError(`Cannot confirm proposal because its status is ${fresh.status.toLowerCase()}.`);
      }

      const actions = proposal.actions as unknown as ProposedAction[];
      const results: ActionResult[] = [];

      // Execute actions sequentially
      for (const action of actions) {
        const title = action.displaySummary?.title || action.type;
        onProgress?.({
          status: 'EXECUTING',
          actionType: action.type,
          title,
          message: `Applying ${action.type}...`,
        });

        await tx.$executeRawUnsafe('SAVEPOINT proposal_action');
        try {
          const actionResult = await this.executeSingleAction(userId, action);
          results.push({
            status: 'SUCCESS',
            actionType: action.type,
            title,
            targetId: action.target?.taskId || action.target?.goalId,
            details: actionResult,
          });

        } catch (err: any) {
          await tx.$executeRawUnsafe('ROLLBACK TO SAVEPOINT proposal_action');
          const safeError = err instanceof AppError ? err.message : 'The action could not be completed.';
          results.push({
            status: 'FAILED',
            actionType: action.type,
            title,
            targetId: action.target?.taskId || action.target?.goalId,
            error: safeError,
          });

        }
        await tx.$executeRawUnsafe('RELEASE SAVEPOINT proposal_action');
      }

      const anySuccess = results.some((r) => r.status === 'SUCCESS');
      const finalStatus = anySuccess ? ProposalStatus.CONFIRMED : ProposalStatus.FAILED;

      // Update proposal with final results and consume token
      const updated = await prisma.actionProposal.update({
        where: { id: proposalId },
        data: {
          status: finalStatus,
          results: results as any,
        },
      });

      const summary = this.synthesizeSummary(actions, results);

      if (proposal.sessionId) {
        // Replace the original review prompt with the committed result on reload.
        await tx.chatMessage.updateMany({
          where: { sessionId: proposal.sessionId, sender: 'assistant', actionCard: { path: ['proposalId'], equals: proposalId } },
          data: { text: summary, actionCard: { applied: anySuccess, requiresConfirmation: false, proposalId } },
        });
      }

      Logger.info(
        `[AssistantProposalService] Proposal ${proposalId} execution completed. Status: ${finalStatus}. Results: ${results.length} actions evaluated.`
      );

      return {
        proposal: updated,
        results,
        alreadyExecuted: false,
        summary,
      };
    });
    if (!outcome.alreadyExecuted && onProgress) {
      for (const result of outcome.results) {
        onProgress({status: result.status, actionType: result.actionType, title: result.title,
          message: result.status === 'SUCCESS' ? `Completed ${result.actionType}` : `Failed: ${result.error}`});
      }
    }
    return outcome;
  }

  /**
   * User explicitly cancels an ActionProposal.
   */
  public static async cancelProposal(userId: string, proposalId: string) {
    const proposal = await this.getProposalById(userId, proposalId);

    if (proposal.status !== ProposalStatus.CANCELLED) {
      const changed = await prisma.actionProposal.updateMany({
        where: { id: proposalId, userId, status: ProposalStatus.PENDING },
        data: { status: ProposalStatus.CANCELLED, cancelReason: 'USER_CANCELLED' },
      });
      if (!changed.count) throw new BadRequestError('This proposal can no longer be cancelled.');
    }

    return {
      proposalId,
      status: 'CANCELLED',
      message: "Cancelled. I didn't make any changes.",
    };
  }

  /**
   * Executes an individual approved action using real domain services.
   */
  private static async executeSingleAction(userId: string, action: ProposedAction): Promise<any> {
    const { type, target, data } = action;

    switch (type) {
      case 'CREATE_TASK': {
        if (!data?.title) throw new BadRequestError('Task title is required');
        const taskType = this.normalizeTaskType(data.taskType) || TaskType.STUDY;
        const estimatedDurationMinutes = this.normalizeDuration(data.estimatedDurationMinutes) || 30;
        return await TasksService.createTask(userId, {
          title: data.title,
          description: data.description,
          taskType,
          priority: data.priority as TaskPriority,
          estimatedDurationMinutes,
          dueDate: data.dueDate,
          courseId: data.courseId,
          goalId: data.goalId,
        });
      }

      case 'UPDATE_TASK': {
        const taskId = target?.taskId || target?.id || data?.taskId || (action as any).taskId;
        if (!taskId) throw new BadRequestError('Task ID is required to update a task');

        // Check if task exists and belongs to user
        const existing = await prisma.task.findFirst({ where: { id: taskId, userId } });
        if (!existing) {
          throw new NotFoundError(`The task '${target?.title || taskId}' was no longer available, so I couldn't update it.`);
        }

        return await TasksService.updateTask(userId, taskId, {
          title: data?.title,
          description: data?.description,
          priority: data?.priority as TaskPriority,
          status: data?.status as TaskStatus,
          dueDate: data?.dueDate,
          estimatedDurationMinutes: data?.estimatedDurationMinutes ? this.normalizeDuration(data.estimatedDurationMinutes) : undefined,
          taskType: data?.taskType ? this.normalizeTaskType(data.taskType) : undefined,
        });
      }

      case 'COMPLETE_TASK': {
        const taskId = target?.taskId || target?.id || data?.taskId || (action as any).taskId;
        if (!taskId) throw new BadRequestError('Task ID is required to complete a task');

        const existing = await prisma.task.findFirst({ where: { id: taskId, userId } });
        if (!existing) {
          throw new NotFoundError(`The task '${target?.title || taskId}' was no longer available, so I couldn't complete it.`);
        }

        return await TasksService.completeTask(
          userId,
          taskId,
          data?.actualDurationMinutes ? { actualDurationMinutes: Number(data.actualDurationMinutes) } : undefined
        );
      }

      case 'DELETE_TASK': {
        const taskId = target?.taskId || target?.id || data?.taskId || (action as any).taskId;
        if (!taskId) throw new BadRequestError('Task ID is required to delete a task');

        const existing = await prisma.task.findFirst({ where: { id: taskId, userId } });
        if (!existing) {
          throw new NotFoundError(`The task '${target?.title || taskId}' was no longer available, so I couldn't delete it.`);
        }

        return await TasksService.deleteTask(userId, taskId);
      }

      case 'CREATE_GOAL': {
        if (!data?.title) throw new BadRequestError('Goal title is required');
        return await GoalsService.createGoal(userId, {
          title: data.title,
          description: data.description,
          targetDate: data.targetDate,
          courseId: data.courseId,
          autoDecompose: Boolean(data.autoDecompose),
        });
      }

      case 'UPDATE_GOAL': {
        const goalId = target?.goalId || target?.id || data?.goalId;
        if (!goalId) throw new BadRequestError('Goal ID is required to update a goal');

        const existing = await prisma.goal.findFirst({ where: { id: goalId, userId } });
        if (!existing) {
          throw new NotFoundError(`The goal '${target?.title || goalId}' was no longer available, so I couldn't update it.`);
        }

        return await GoalsService.updateGoal(userId, goalId, {
          title: data?.title,
          description: data?.description,
          targetDate: data?.targetDate,
          status: data?.status as GoalStatus,
        });
      }

      case 'DELETE_GOAL': {
        const goalId = target?.goalId || target?.id || data?.goalId;
        if (!goalId) throw new BadRequestError('Goal ID is required to delete a goal');

        const existing = await prisma.goal.findFirst({ where: { id: goalId, userId } });
        if (!existing) {
          throw new NotFoundError(`The goal '${target?.title || goalId}' was no longer available, so I couldn't delete it.`);
        }

        return await GoalsService.deleteGoal(userId, goalId);
      }

      case 'GENERATE_SCHEDULE': {
        return await ScheduleService.runAutoSchedule(userId, {
          startDate: data?.startDate,
          days: data?.days ? Number(data.days) : 7,
          taskIds: data?.taskIds,
        });
      }

      case 'REPLAN_SCHEDULE': {
        const now = new Date();
        const sevenDaysLater = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000);
        return await ReplanningService.replanSchedule(userId, {
          trigger: ReplanTrigger.MANUAL,
          startDate: now,
          endDate: sevenDaysLater,
          reason: data?.reason || 'Manual adaptive replan requested from Planner workspace.',
        });
      }

      case 'REMEMBER_PREFERENCE': {
        const key = data?.key || target?.key;
        const value = data?.value;
        if (!key || !value) throw new BadRequestError('Key and value are required to store a preference');
        return await AssistantMemoryService.rememberPreference(userId, key, value, data?.category);
      }

      case 'FORGET_MEMORY': {
        const key = target?.key || data?.key;
        if (!key) throw new BadRequestError('Memory key is required to forget a preference');
        return await AssistantMemoryService.forgetMemory(userId, key);
      }

      default:
        throw new BadRequestError(`Unsupported action type: ${(action as any).type}`);
    }
  }

  /**
   * Synthesizes an honest, transparent user-facing summary driven strictly by actual results.
   */
  public static synthesizeSummary(actions: ProposedAction[], results: ActionResult[]): string {
    const successItems: string[] = [];
    const failureItems: string[] = [];

    for (let i = 0; i < actions.length; i++) {
      const act = actions[i];
      const res = results[i] || { status: 'FAILED', error: 'Action execution did not complete' };
      const title = act.displaySummary?.title || act.target?.title || 'item';

      if (res.status === 'SUCCESS') {
        switch (act.type) {
          case 'CREATE_TASK':
            successItems.push(`created task "${title}"`);
            break;
          case 'UPDATE_TASK':
            successItems.push(`updated task "${title}"`);
            break;
          case 'COMPLETE_TASK':
            successItems.push(`completed task "${title}"`);
            break;
          case 'DELETE_TASK':
            successItems.push(`deleted task "${title}"`);
            break;
          case 'CREATE_GOAL':
            successItems.push(`created goal "${title}"`);
            break;
          case 'UPDATE_GOAL':
            successItems.push(`updated goal "${title}"`);
            break;
          case 'DELETE_GOAL':
            successItems.push(`deleted goal "${title}"`);
            break;
          case 'GENERATE_SCHEDULE':
            successItems.push(`generated ${res.details?.createdBlocks?.length ?? res.details?.createdBlocksCount ?? 0} blocks with ${res.details?.unscheduledTasks?.length ?? 0} tasks unplaced`);
            break;
          case 'REPLAN_SCHEDULE':
            successItems.push(`created ${res.details?.metadata?.newBlocksCount ?? 0} replacement blocks with ${res.details?.unscheduledTasks?.length ?? 0} tasks unplaced`);
            break;
          case 'REMEMBER_PREFERENCE':
            successItems.push(`saved preference for "${title}"`);
            break;
          case 'FORGET_MEMORY':
            successItems.push(`removed stored memory for "${title}"`);
            break;
        }
      } else {
        failureItems.push(`couldn't ${act.displaySummary?.operation?.toLowerCase() || 'update'} "${title}" (${res.error || 'operation failed'})`);
      }
    }

    if (failureItems.length === 0) {
      return `Done. I ${successItems.join(', and ')}.`;
    }

    if (successItems.length === 0) {
      return `I wasn't able to complete the requested changes: ${failureItems.join('; ')}. Your planner data is unchanged.`;
    }

    return `Done. I ${successItems.join(', and ')}, but I ${failureItems.join('; ')}.`;
  }
}
