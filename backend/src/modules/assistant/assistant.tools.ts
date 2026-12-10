import { AppError } from '../../core/errors/appError.js';
import { LLMToolDefinition } from '../../engines/ai/llm.client.js';
import { GoalsService } from '../goals/goals.service.js';
import { GoalPlanningService } from '../goals/goalPlanning.service.js';
import { TasksService } from '../tasks/tasks.service.js';
import { ScheduleService } from '../schedule/schedule.service.js';
import { PlannerService } from '../planner/planner.service.js';
import { ReplanningService } from '../planner/replanning.service.js';
import { CalendarService } from '../calendar/calendar.service.js';
import { CoursesService } from '../courses/courses.service.js';
import { ReflectionService } from '../reflection/reflection.service.js';
import { UsersService } from '../users/users.service.js';
import { AssistantMemoryService } from './assistant.memory.js';
import { AssistantProposalService } from './assistant.proposal.service.js';
import { getDateRangeBounds } from '../../core/utils/date.js';
import { prisma } from '../../core/database/prisma.js';
import { Logger } from '../../core/logging/logger.js';
import {
  TaskStatus,
  TaskPriority,
  TaskType,
  TaskCategory,
  PreferredTime,
  TaskDifficulty,
  CalendarEventType,
  ReplanTrigger,
} from '@prisma/client';
import { z } from 'zod';

// ============================================================================
// TWO-PHASE CONFIRMATION TOKEN STORE (BRICK 9)
// ============================================================================
interface PendingConfirmation {
  action: string;
  targetId: string;
  userId: string;
  expiresAt: number;
}
const confirmationStore = new Map<string, PendingConfirmation>();

export function createConfirmationToken(userId: string, action: string, targetId: string): string {
  const token = `confirm_${action}_${targetId}_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
  confirmationStore.set(token, {
    action,
    targetId,
    userId,
    expiresAt: Date.now() + 5 * 60 * 1000, // 5 min TTL
  });
  return token;
}

export function validateConfirmationToken(userId: string, action: string, targetId: string, token?: string): boolean {
  if (!token) return false;
  const entry = confirmationStore.get(token);
  if (!entry) return false;
  if (entry.userId !== userId || entry.action !== action || entry.targetId !== targetId) return false;
  if (Date.now() > entry.expiresAt) {
    confirmationStore.delete(token);
    return false;
  }
  confirmationStore.delete(token); // Single use
  return true;
}

// ============================================================================
// TOOL DEFINITIONS FOR LLM
// ============================================================================
export const ASSISTANT_TOOL_DEFINITIONS: LLMToolDefinition[] = [
  // ----------------------------------------------------
  // PHASE 3 SCHEDULER & TASK TOOLS (SNAKE_CASE)
  // ----------------------------------------------------
  {
    name: 'create_task',
    description: 'Create a task in the user workspace with duration, priority, category, deadline, preferred time, difficulty, and optional course/prerequisites.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Clear, actionable title of the task' },
        description: { type: 'string', description: 'Optional task details or instructions' },
        estimatedDurationMinutes: { type: 'number', description: 'Estimated duration in minutes (e.g. 30, 45, 60, 90, 120)' },
        priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'], description: 'Task priority level' },
        category: { type: 'string', enum: ['STUDY', 'ASSIGNMENT', 'PROJECT', 'PERSONAL', 'WORK', 'OTHER'], description: 'Task category' },
        deadline: { type: 'string', description: 'ISO 8601 deadline date string (e.g. 2026-09-15T18:00:00.000Z)' },
        preferredTime: { type: 'string', enum: ['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT', 'ANY'], description: 'Preferred time of day to schedule' },
        difficulty: { type: 'string', enum: ['EASY', 'MEDIUM', 'HARD'], description: 'Perceived difficulty' },
        prerequisiteTaskIds: { type: 'array', items: { type: 'string' }, description: 'UUIDs of prerequisite tasks that must be completed first' },
        courseId: { type: 'string', description: 'Optional associated course UUID' },
      },
      required: ['title'],
    },
  },
  {
    name: 'update_task',
    description: 'Update properties of an existing task (title, description, duration, priority, category, deadline, preferred time, difficulty, or status).',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'UUID of the task to update' },
        title: { type: 'string', description: 'Updated title' },
        description: { type: 'string', description: 'Updated description' },
        estimatedDurationMinutes: { type: 'number', description: 'Updated estimated duration in minutes' },
        priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] },
        category: { type: 'string', enum: ['STUDY', 'ASSIGNMENT', 'PROJECT', 'PERSONAL', 'WORK', 'OTHER'] },
        deadline: { type: 'string', description: 'Updated deadline in ISO 8601 format' },
        preferredTime: { type: 'string', enum: ['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT', 'ANY'] },
        difficulty: { type: 'string', enum: ['EASY', 'MEDIUM', 'HARD'] },
        status: { type: 'string', enum: ['PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'MISSED', 'CANCELLED'] },
        prerequisiteTaskIds: { type: 'array', items: { type: 'string' } },
        courseId: { type: 'string' },
      },
      required: ['taskId'],
    },
  },
  {
    name: 'delete_task',
    description: 'Delete a task from the user workspace. Automatically cascades to remove associated schedule blocks.',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'UUID of the task to delete' },
      },
      required: ['taskId'],
    },
  },
  {
    name: 'complete_task',
    description: 'Mark a task as completed in the database and optionally record actual minutes spent.',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'UUID of the task to mark completed' },
        actualDurationMinutes: { type: 'number', description: 'Actual duration spent in minutes' },
      },
      required: ['taskId'],
    },
  },
  {
    name: 'get_tasks',
    description: 'Retrieve user tasks with optional category, priority, status, course, range ("today", "tomorrow", "week", "overdue", "pending", "all") filters.',
    parameters: {
      type: 'object',
      properties: {
        range: { type: 'string', enum: ['today', 'tomorrow', 'week', 'overdue', 'pending', 'all'] },
        status: { type: 'string', enum: ['PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'MISSED', 'CANCELLED'] },
        priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] },
        category: { type: 'string', enum: ['STUDY', 'ASSIGNMENT', 'PROJECT', 'PERSONAL', 'WORK', 'OTHER'] },
        courseId: { type: 'string', description: 'Filter tasks for a specific course UUID' },
        limit: { type: 'number', description: 'Maximum tasks to return (default: 30)' },
      },
    },
  },
  {
    name: 'generate_schedule',
    description: 'Run the Phase 2 deterministic constraint scheduler engine to place tasks into conflict-free schedule blocks based on availability and calendar events.',
    parameters: {
      type: 'object',
      properties: {
        startDate: { type: 'string', description: 'Start of planning window (ISO 8601 string)' },
        endDate: { type: 'string', description: 'End of planning window (ISO 8601 string)' },
        taskIds: { type: 'array', items: { type: 'string' }, description: 'Optional specific task UUIDs to schedule' },
        bufferMinutes: { type: 'number', description: 'Buffer between schedule blocks in minutes (default: 10)' },
      },
      required: ['startDate', 'endDate'],
    },
  },
  {
    name: 'get_schedule',
    description: 'Retrieve calendar schedule blocks for a date range or keyword range ("today", "tomorrow", "week", "month").',
    parameters: {
      type: 'object',
      properties: {
        startDate: { type: 'string', description: 'Start date ISO string' },
        endDate: { type: 'string', description: 'End date ISO string' },
        range: { type: 'string', enum: ['today', 'tomorrow', 'week', 'month'] },
      },
    },
  },
  {
    name: 'get_calendar_events',
    description: 'Retrieve fixed calendar events (lectures, fixed meetings, commitments) in the specified date range.',
    parameters: {
      type: 'object',
      properties: {
        startDate: { type: 'string', description: 'Start date ISO string' },
        endDate: { type: 'string', description: 'End date ISO string' },
        eventType: { type: 'string', enum: ['FIXED_EVENT', 'SCHEDULED_TASK'] },
      },
    },
  },
  {
    name: 'reschedule_task',
    description: 'Reschedule an existing task to a target date and optional time of day. Removes existing blocks and invokes the deterministic scheduler.',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'UUID of the task to reschedule' },
        targetDate: { type: 'string', description: 'Target date (ISO string or YYYY-MM-DD)' },
        targetTimeOfDay: { type: 'string', enum: ['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT', 'ANY'], description: 'Optional preferred time of day' },
      },
      required: ['taskId', 'targetDate'],
    },
  },
  {
    name: 'lock_schedule_block',
    description: 'Lock a schedule block so the deterministic scheduler will not move, overwrite, or delete it during replanning.',
    parameters: {
      type: 'object',
      properties: {
        blockId: { type: 'string', description: 'UUID of the schedule block to lock' },
      },
      required: ['blockId'],
    },
  },
  {
    name: 'unlock_schedule_block',
    description: 'Unlock a schedule block to allow the deterministic scheduler to move or replan it.',
    parameters: {
      type: 'object',
      properties: {
        blockId: { type: 'string', description: 'UUID of the schedule block to unlock' },
      },
      required: ['blockId'],
    },
  },
  {
    name: 'get_planning_context',
    description: 'Retrieve full deterministic planning context: user preferences, pending tasks, recurring availability, and calendar events.',
    parameters: {
      type: 'object',
      properties: {
        startDate: { type: 'string', description: 'Optional start date ISO string' },
        endDate: { type: 'string', description: 'Optional end date ISO string' },
      },
    },
  },
  {
    name: 'replan_schedule',
    description: 'Trigger adaptive replanning and schedule recovery when reality diverges from the plan (missed task, new calendar event, schedule drift, or manual replan request). The deterministic scheduler recalculates the affected window while preserving completed work, fixed events, and locked blocks.',
    parameters: {
      type: 'object',
      properties: {
        trigger: {
          type: 'string',
          enum: ['MISSED_TASK', 'NEW_EVENT', 'SCHEDULE_DRIFT', 'MANUAL'],
          description: 'Trigger type for replanning',
        },
        startDate: { type: 'string', description: 'Start of affected replan window (ISO 8601 string)' },
        endDate: { type: 'string', description: 'End of affected replan window (ISO 8601 string)' },
        taskId: { type: 'string', description: 'Optional UUID of the task that was missed or drifted' },
        scheduleBlockId: { type: 'string', description: 'Optional UUID of the schedule block that was missed' },
        reason: { type: 'string', description: 'Reason for replanning' },
      },
      required: ['trigger'],
    },
  },
  {
    name: 'mark_task_missed',
    description: 'Mark a scheduled task or schedule block as MISSED and adaptively recover the remaining schedule using the deterministic scheduler engine.',
    parameters: {
      type: 'object',
      properties: {
        scheduleBlockId: { type: 'string', description: 'UUID of the schedule block that was missed' },
        taskId: { type: 'string', description: 'UUID of the task that was missed' },
        reason: { type: 'string', description: 'Optional explanation of why the session was missed' },
      },
    },
  },

  // ----------------------------------------------------
  // READ-ONLY / HELPER TOOLS
  // ----------------------------------------------------
  {
    name: 'getUserProfile',
    description: 'Retrieve user basic profile info: name, timezone, energy pattern, and operating hours.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'getUserContext',
    description: 'Retrieve user preferences: work hours, energy curve, work days, and autonomy settings.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'getProgress',
    description: 'Retrieve real task completion metrics and adherence for today and this week.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'getCourses',
    description: 'Retrieve enrolled academic courses, codes, credit hours, and upcoming exam dates.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'getGoals',
    description: 'Retrieve active high-level academic and study goals.',
    parameters: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'getTasks',
    description: 'Retrieve tasks with optional range filter ("today", "tomorrow", "week", "overdue", "pending", "all") and course/priority/status filters.',
    parameters: {
      type: 'object',
      properties: {
        range: {
          type: 'string',
          enum: ['today', 'tomorrow', 'week', 'overdue', 'pending', 'all'],
          description: 'Temporal range for task due dates in user timezone',
        },
        status: { type: 'string', enum: ['PENDING', 'SCHEDULED', 'COMPLETED', 'SKIPPED'] },
        priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] },
        courseId: { type: 'string', description: 'Filter tasks for a specific course ID' },
        goalId: { type: 'string', description: 'Filter tasks for a specific goal ID' },
        limit: { type: 'number', description: 'Maximum tasks to return (default: 20)' },
      },
    },
  },
  {
    name: 'getSchedule',
    description: 'Retrieve calendar schedule blocks for "today", "tomorrow", "week", or a custom date range.',
    parameters: {
      type: 'object',
      properties: {
        range: {
          type: 'string',
          enum: ['today', 'tomorrow', 'week', 'month'],
          description: 'Calendar view range in user timezone',
        },
        startDate: { type: 'string', description: 'Optional starting ISO date string' },
      },
    },
  },
  {
    name: 'getReflectionMetrics',
    description: 'Retrieve logged focus minutes, schedule adherence, and task skip/completion counts.',
    parameters: {
      type: 'object',
      properties: {
        range: { type: 'string', enum: ['day', 'week', 'month'] },
      },
    },
  },
  {
    name: 'get_reflection',
    description: 'Retrieve deterministic reflection metrics, planning analytics, and completion patterns for a DAILY or WEEKLY period.',
    parameters: {
      type: 'object',
      properties: {
        period: {
          type: 'string',
          enum: ['DAILY', 'WEEKLY'],
          description: 'Period type for reflection aggregation (DAILY or WEEKLY)',
        },
        startDate: {
          type: 'string',
          description: 'ISO 8601 date string representing the start of the reflection period',
        },
        endDate: {
          type: 'string',
          description: 'ISO 8601 date string representing the end of the reflection period (for weekly periods)',
        },
      },
      required: ['period'],
    },
  },
  {
    name: 'check_task_fit',
    description: 'Preview whether the selected unfinished task fits before a deadline using the scheduler. Returns unplaced minutes without changing any records.',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'Owned task ID from getTasks' },
        endDate: { type: 'string', description: 'Requested cutoff as an ISO timestamp with timezone offset' },
      },
      required: ['taskId', 'endDate'],
    },
  },
  {
    name: 'get_planning_risks',
    description: 'Retrieve proactive planning analysis, capacity deficits, deadline risks, and intelligent recommendations for the planning horizon.',
    parameters: {
      type: 'object',
      properties: {
        startDate: {
          type: 'string',
          description: 'ISO 8601 date string for start of analysis horizon',
        },
        endDate: {
          type: 'string',
          description: 'ISO 8601 date string for end of analysis horizon',
        },
        severity: {
          type: 'string',
          enum: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'],
          description: 'Optional minimum risk severity filter',
        },
      },
    },
  },
  {
    name: 'plan_goal',
    description: 'Decompose a goal, validate dependencies, derive deadlines backward, evaluate capacity feasibility, and optionally generate schedule blocks.',
    parameters: {
      type: 'object',
      properties: {
        goalId: { type: 'string', description: 'UUID of the goal to plan' },
        autoSchedule: { type: 'boolean', description: 'Whether to generate and commit schedule blocks if feasible' },
        targetDate: { type: 'string', description: 'Optional target completion date in ISO 8601 format' },
      },
      required: ['goalId'],
    },
  },
  {
    name: 'get_goal_progress',
    description: 'Retrieve authoritative progress and completion statistics for a goal, including task completion percentage, duration-weighted progress, remaining workload, and deadline feasibility.',
    parameters: {
      type: 'object',
      properties: {
        goalId: { type: 'string', description: 'UUID of the goal' },
      },
      required: ['goalId'],
    },
  },
  {
    name: 'getMemories',
    description: 'Retrieve stored persistent user preferences, study habits, and routines.',
    parameters: {
      type: 'object',
      properties: {
        category: { type: 'string', description: 'Optional category (e.g. "preference", "routine")' },
      },
    },
  },

  {
    name: 'proposeActions',
    description: 'Propose one or more CRUD mutations to the user workspace for user review and confirmation via popup modal. Use read tools (e.g. getTasks, getGoals) first to locate entity IDs. Never execute mutations directly; always propose them with this tool when the user requests changes.',
    parameters: {
      type: 'object',
      properties: {
        actions: {
          type: 'array',
          description: 'List of planned CRUD actions requested explicitly by the user',
          items: {
            type: 'object',
            properties: {
              type: {
                type: 'string',
                enum: [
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
                ],
                description: 'Permitted action type from ZeitPlan whitelist',
              },
              target: {
                type: 'object',
                description: 'Existing entity identifier (must be resolved via read tools first)',
                properties: {
                  taskId: { type: 'string', description: 'UUID of target task' },
                  goalId: { type: 'string', description: 'UUID of target goal' },
                  key: { type: 'string', description: 'Memory key' },
                  title: { type: 'string', description: 'Human-readable title for preview' },
                },
              },
              data: {
                type: 'object',
                description: 'Properties to create or update',
                properties: {
                  title: { type: 'string' },
                  description: { type: 'string' },
                  taskType: {
                    type: 'string',
                    enum: ['STUDY', 'PRACTICE', 'READING', 'FLASHCARDS', 'ASSIGNMENT', 'REVISION', 'GENERAL', 'EXAM'],
                  },
                  priority: {
                    type: 'string',
                    enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
                  },
                  estimatedDurationMinutes: { type: 'number' },
                  dueDate: { type: 'string' },
                  targetDate: { type: 'string' },
                  status: { type: 'string' },
                  actualDurationMinutes: { type: 'number' },
                  courseId: { type: 'string' },
                  goalId: { type: 'string' },
                  days: { type: 'number' },
                  reason: { type: 'string' },
                  key: { type: 'string' },
                  value: { type: 'string' },
                },
              },
            },
            required: ['type'],
          },
        },
      },
      required: ['actions'],
    },
  },

  // ----------------------------------------------------
  // WRITE / MUTATION TOOLS (FOR DIRECT CALLS / TESTING)
  // ----------------------------------------------------
  {
    name: 'createTask',
    description: 'Create a real task in the user workspace with duration, priority, due date, and optional course/goal relation.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Clear, actionable title of the task' },
        description: { type: 'string', description: 'Optional task details or instructions' },
        taskType: {
          type: 'string',
          enum: ['STUDY', 'PRACTICE', 'READING', 'FLASHCARDS', 'ASSIGNMENT', 'REVISION', 'GENERAL', 'EXAM'],
          description: 'Type of task',
        },
        priority: {
          type: 'string',
          enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
          description: 'Priority level (default: MEDIUM)',
        },
        estimatedDurationMinutes: {
          type: 'number',
          description: 'Estimated duration in minutes (e.g. 30, 45, 60, 90)',
        },
        dueDate: {
          type: 'string',
          description: 'ISO 8601 due date for the task (e.g. 2026-09-08T18:00:00.000Z)',
        },
        courseId: { type: 'string', description: 'Optional course ID to attach' },
        goalId: { type: 'string', description: 'Optional goal ID to attach' },
      },
      required: ['title'],
    },
  },
  {
    name: 'updateTask',
    description: 'Update properties of an existing task (e.g. move due date, change priority, change duration).',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'UUID of the task to update' },
        title: { type: 'string', description: 'New task title' },
        description: { type: 'string', description: 'New description' },
        priority: { type: 'string', enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'] },
        status: { type: 'string', enum: ['PENDING', 'SCHEDULED', 'COMPLETED', 'SKIPPED'] },
        dueDate: { type: 'string', description: 'New due date in ISO 8601 format' },
        estimatedDurationMinutes: { type: 'number' },
        taskType: { type: 'string', enum: ['STUDY', 'PRACTICE', 'READING', 'FLASHCARDS', 'ASSIGNMENT', 'REVISION', 'GENERAL', 'EXAM'] },
      },
      required: ['taskId'],
    },
  },
  {
    name: 'completeTask',
    description: 'Mark a task as completed in the database and record actual minutes spent.',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'UUID of the task to complete' },
        actualDurationMinutes: { type: 'number', description: 'Actual minutes spent on task' },
      },
      required: ['taskId'],
    },
  },
  {
    name: 'deleteTask',
    description: 'Delete a task from the user workspace. If no confirmation token is provided, a confirmation token is issued for user review.',
    parameters: {
      type: 'object',
      properties: {
        taskId: { type: 'string', description: 'UUID of the task to delete' },
        confirmationToken: { type: 'string', description: 'Confirmation token returned when deletion was proposed' },
      },
      required: ['taskId'],
    },
  },
  {
    name: 'createGoal',
    description: 'Create a high-level academic goal or milestone in PostgreSQL.',
    parameters: {
      type: 'object',
      properties: {
        title: { type: 'string', description: 'Title of the goal' },
        description: { type: 'string', description: 'Goal description or criteria' },
        targetDate: { type: 'string', description: 'Target completion date in ISO format' },
        courseId: { type: 'string', description: 'Optional associated course ID' },
        autoDecompose: { type: 'boolean', description: 'Whether to break down into subtasks immediately' },
      },
      required: ['title'],
    },
  },
  {
    name: 'updateGoal',
    description: 'Update an existing goal title, target date, or status (ACTIVE, COMPLETED, ARCHIVED).',
    parameters: {
      type: 'object',
      properties: {
        goalId: { type: 'string', description: 'UUID of the goal to update' },
        title: { type: 'string', description: 'New title' },
        description: { type: 'string', description: 'New description' },
        targetDate: { type: 'string', description: 'New target date' },
        status: { type: 'string', enum: ['ACTIVE', 'COMPLETED', 'ARCHIVED'] },
      },
      required: ['goalId'],
    },
  },
  {
    name: 'deleteGoal',
    description: 'Delete a goal from the user workspace. If no confirmation token is provided, a confirmation token is issued for user review.',
    parameters: {
      type: 'object',
      properties: {
        goalId: { type: 'string', description: 'UUID of the goal to delete' },
        confirmationToken: { type: 'string', description: 'Confirmation token returned when deletion was proposed' },
      },
      required: ['goalId'],
    },
  },
  {
    name: 'generateSchedule',
    description: 'Run the deterministic constraint scheduler engine to optimize and place tasks into schedule blocks.',
    parameters: {
      type: 'object',
      properties: {
        startDate: { type: 'string', description: 'Starting date for schedule calculation' },
        days: { type: 'number', description: 'Number of days to schedule (default: 7)' },
        taskIds: { type: 'array', items: { type: 'string' }, description: 'Optional specific task IDs to place' },
      },
    },
  },
  {
    name: 'replanSchedule',
    description: 'Trigger deterministic replanning to reschedule missed tasks or adjust to deadline changes.',
    parameters: {
      type: 'object',
      properties: {
        reason: { type: 'string', description: 'Reason for replanning' },
      },
    },
  },
  {
    name: 'decomposeGoal',
    description: 'Decompose a high-level goal into structured milestone tasks using the decomposition engine.',
    parameters: {
      type: 'object',
      properties: {
        goalId: { type: 'string', description: 'UUID of the goal to decompose' },
        autoCreateTasks: { type: 'boolean', description: 'Whether to immediately save the generated tasks' },
      },
      required: ['goalId'],
    },
  },
  {
    name: 'rememberUserPreference',
    description: 'Save a persistent user preference, routine, or constraint into durable memory.',
    parameters: {
      type: 'object',
      properties: {
        key: { type: 'string', description: 'Short identifier key (e.g. "preferred_focus_duration", "preferred_study_time")' },
        value: { type: 'string', description: 'Value of preference (e.g. "90 minutes", "morning")' },
        category: { type: 'string', description: 'Category (default: "preference")' },
      },
      required: ['key', 'value'],
    },
  },
  {
    name: 'forgetUserMemory',
    description: 'Remove a stored user preference or memory by key. Requires confirmation token.',
    parameters: {
      type: 'object',
      properties: {
        key: { type: 'string', description: 'Key of the memory to remove' },
        confirmationToken: { type: 'string', description: 'Confirmation token returned when removal was proposed' },
      },
      required: ['key'],
    },
  },
];

// ============================================================================
// TOOL RESULT INTERFACES & NORMALIZATION
// ============================================================================
export interface ToolErrorDetail {
  code: string;
  message: string;
}

export interface ToolResult<T = any> {
  success: boolean;
  data?: T;
  error?: ToolErrorDetail;
}

export interface ToolExecutionResult {
  success: boolean;
  data?: any;
  error?: string;
  errorCode?: string;
  errorDetail?: ToolErrorDetail;
  requiresConfirmation?: boolean;
  confirmationToken?: string;
  actionCard?: {
    id: string;
    title: string;
    whatChanged: string | string[];
    whyItChanged: string;
    whatIsAffected: string;
    applied: boolean;
    requiresConfirmation?: boolean;
    confirmationToken?: string;
    actionType?: string;
    targetId?: string;
    proposalId?: string;
    hasDeletions?: boolean;
    actions?: any[];
  };
}

export function normalizeToolName(name: string): string {
  switch (name) {
    case 'createTask': return 'create_task';
    case 'updateTask': return 'update_task';
    case 'deleteTask': return 'deleteTask';
    case 'completeTask': return 'complete_task';
    case 'getTasks': return 'get_tasks';
    case 'generateSchedule': return 'generate_schedule';
    case 'getSchedule': return 'get_schedule';
    case 'getCalendarEvents': return 'get_calendar_events';
    case 'rescheduleTask': return 'reschedule_task';
    case 'lockScheduleBlock': return 'lock_schedule_block';
    case 'unlockScheduleBlock': return 'unlock_schedule_block';
    case 'getPlanningContext': return 'get_planning_context';
    case 'getUserProfile':
    case 'get_user_profile': return 'getUserProfile';
    case 'getUserContext':
    case 'get_user_context': return 'getUserContext';
    case 'getProgress':
    case 'get_progress': return 'getProgress';
    case 'getCourses':
    case 'get_courses': return 'getCourses';
    case 'getGoals':
    case 'get_goals': return 'getGoals';
    case 'getMemories':
    case 'get_memories': return 'getMemories';
    case 'proposeActions':
    case 'propose_actions': return 'proposeActions';
    case 'createGoal':
    case 'create_goal': return 'createGoal';
    case 'updateGoal':
    case 'update_goal': return 'updateGoal';
    case 'deleteGoal':
    case 'delete_goal': return 'deleteGoal';
    case 'replanSchedule':
    case 'replan_schedule': return 'replan_schedule';
    case 'markTaskMissed':
    case 'mark_task_missed': return 'mark_task_missed';
    case 'decomposeGoal':
    case 'decompose_goal': return 'decomposeGoal';
    case 'plan_goal':
    case 'planGoal': return 'plan_goal';
    case 'get_goal_progress':
    case 'getGoalProgress': return 'get_goal_progress';
    case 'rememberUserPreference':
    case 'remember_user_preference': return 'rememberUserPreference';
    case 'forgetUserMemory':
    case 'forget_user_memory': return 'forgetUserMemory';
    default: return name;
  }
}

export function normalizeToolArgs(toolName: string, rawArgs: Record<string, any>): Record<string, any> {
  const args: Record<string, any> = { ...rawArgs };
  delete args.userId; // Enforce server-side authenticated userId

  const norm = normalizeToolName(toolName);
  if (norm === 'create_task' || norm === 'update_task') {
    // category mapping from taskType
    if (!args.category && args.taskType) {
      const tt = String(args.taskType).toUpperCase();
      if (['STUDY', 'ASSIGNMENT', 'PROJECT', 'PERSONAL', 'WORK', 'OTHER'].includes(tt)) {
        args.category = tt;
      } else if (tt === 'EXAM' || tt === 'PRACTICE' || tt === 'READING' || tt === 'REVISION') {
        args.category = 'STUDY';
      } else {
        args.category = 'OTHER';
      }
    }
    // deadline mapping from dueDate
    if (!args.deadline && args.dueDate) {
      args.deadline = args.dueDate;
    }
    // duration mapping
    if (args.estimatedDuration && !args.estimatedDurationMinutes) {
      args.estimatedDurationMinutes = args.estimatedDuration;
    }
    // prerequisite ids mapping
    if (args.prerequisiteIds && !args.prerequisiteTaskIds) {
      args.prerequisiteTaskIds = args.prerequisiteIds;
    }
    // Omit goalId from tool mutations (scoped out in Phase 3)
    delete args.goalId;
  }

  if (norm === 'generate_schedule') {
    if (!args.startDate) {
      const now = new Date();
      args.startDate = now.toISOString();
      const days = typeof args.days === 'number' && args.days > 0 ? args.days : 7;
      const end = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
      args.endDate = end.toISOString();
    } else if (!args.endDate && args.days) {
      const start = new Date(args.startDate);
      const days = typeof args.days === 'number' && args.days > 0 ? args.days : 7;
      const end = new Date(start.getTime() + days * 24 * 60 * 60 * 1000);
      args.endDate = end.toISOString();
    }
  }
  return args;
}

// ============================================================================
// ZOD VALIDATION SCHEMAS (BRICK 8)
// ============================================================================
const ToolSchemas: Record<string, z.ZodType<any>> = {
  // Read-only / helper tools
  getUserProfile: z.object({}).passthrough(),
  getUserContext: z.object({}).passthrough(),
  getProgress: z.object({}).passthrough(),
  getCourses: z.object({}).passthrough(),
  getGoals: z.object({}).passthrough(),
  getReflectionMetrics: z.object({
    range: z.enum(['day', 'week', 'month']).optional(),
  }),
  get_reflection: z.object({
    period: z.enum(['DAILY', 'WEEKLY']),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }),
  check_task_fit: z.object({ taskId: z.string().min(1), endDate: z.string().datetime({ offset: true }) }),
  get_planning_risks: z.object({
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    severity: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  }),
  getMemories: z.object({
    category: z.string().optional(),
  }),

  // Phase 3 Snake_Case Tools
  create_task: z.object({
    title: z.string().min(1, 'Task title is required'),
    description: z.string().optional(),
    category: z.enum(['STUDY', 'ASSIGNMENT', 'PROJECT', 'PERSONAL', 'WORK', 'OTHER']).optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    estimatedDurationMinutes: z.number().int().positive().max(1440).optional(),
    deadline: z.string().optional(),
    preferredTime: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT', 'ANY']).optional(),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
    prerequisiteTaskIds: z.array(z.string()).optional(),
    courseId: z.string().optional(),
  }).passthrough(),

  update_task: z.object({
    taskId: z.string().min(1, 'taskId is required'),
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    category: z.enum(['STUDY', 'ASSIGNMENT', 'PROJECT', 'PERSONAL', 'WORK', 'OTHER']).optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    estimatedDurationMinutes: z.number().int().positive().max(1440).optional(),
    deadline: z.string().optional(),
    preferredTime: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT', 'ANY']).optional(),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
    status: z.enum(['PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'MISSED', 'CANCELLED']).optional(),
    prerequisiteTaskIds: z.array(z.string()).optional(),
    courseId: z.string().optional(),
  }).passthrough(),

  delete_task: z.object({
    taskId: z.string().min(1, 'taskId is required'),
  }).passthrough(),

  complete_task: z.object({
    taskId: z.string().min(1, 'taskId is required'),
    actualDurationMinutes: z.number().int().positive().max(1440).optional(),
  }).passthrough(),

  get_tasks: z.object({
    status: z.enum(['PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'MISSED', 'CANCELLED']).optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    category: z.enum(['STUDY', 'ASSIGNMENT', 'PROJECT', 'PERSONAL', 'WORK', 'OTHER']).optional(),
    courseId: z.string().optional(),
    range: z.enum(['today', 'tomorrow', 'week', 'overdue', 'pending', 'all']).optional(),
    limit: z.number().int().positive().max(100).optional(),
  }).passthrough(),

  generate_schedule: z.object({
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    days: z.number().int().positive().max(30).optional(),
    taskIds: z.array(z.string()).optional(),
    bufferMinutes: z.number().int().nonnegative().max(120).optional(),
  }).passthrough(),

  get_schedule: z.object({
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    range: z.enum(['today', 'tomorrow', 'week', 'month']).optional(),
  }).passthrough(),

  get_calendar_events: z.object({
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    eventType: z.enum(['FIXED_EVENT', 'SCHEDULED_TASK']).optional(),
  }).passthrough(),

  reschedule_task: z.object({
    taskId: z.string().min(1, 'taskId is required'),
    targetDate: z.string().min(1, 'targetDate is required'),
    targetTimeOfDay: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT', 'ANY']).optional(),
  }).passthrough(),

  lock_schedule_block: z.object({
    blockId: z.string().min(1, 'blockId is required'),
  }).passthrough(),

  unlock_schedule_block: z.object({
    blockId: z.string().min(1, 'blockId is required'),
  }).passthrough(),

  get_planning_context: z.object({
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }).passthrough(),

  replan_schedule: z.object({
    trigger: z.enum(['MISSED_TASK', 'NEW_EVENT', 'SCHEDULE_DRIFT', 'MANUAL']).optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    taskId: z.string().optional(),
    scheduleBlockId: z.string().optional(),
    reason: z.string().optional(),
  }).passthrough(),

  mark_task_missed: z.object({
    scheduleBlockId: z.string().optional(),
    taskId: z.string().optional(),
    reason: z.string().optional(),
  }).passthrough(),

  // Legacy camelCase Aliases for backwards-compatibility
  createTask: z.object({
    title: z.string().min(1, 'Title cannot be empty'),
    description: z.string().optional(),
    category: z.enum(['STUDY', 'ASSIGNMENT', 'PROJECT', 'PERSONAL', 'WORK', 'OTHER']).optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    estimatedDurationMinutes: z.number().int().positive().max(1440).optional(),
    deadline: z.string().optional(),
    preferredTime: z.enum(['MORNING', 'AFTERNOON', 'EVENING', 'NIGHT', 'ANY']).optional(),
    difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']).optional(),
    courseId: z.string().optional(),
  }).passthrough(),

  updateTask: z.object({
    taskId: z.string().min(1, 'taskId is required'),
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    status: z.enum(['PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'MISSED', 'CANCELLED']).optional(),
    deadline: z.string().optional(),
    estimatedDurationMinutes: z.number().int().positive().max(1440).optional(),
    category: z.enum(['STUDY', 'ASSIGNMENT', 'PROJECT', 'PERSONAL', 'WORK', 'OTHER']).optional(),
  }).passthrough(),

  completeTask: z.object({
    taskId: z.string().min(1, 'taskId is required'),
    actualDurationMinutes: z.number().int().positive().max(1440).optional(),
  }).passthrough(),

  deleteTask: z.object({
    taskId: z.string().min(1, 'taskId is required'),
    confirmationToken: z.string().optional(),
  }).passthrough(),

  getTasks: z.object({
    range: z.enum(['today', 'tomorrow', 'week', 'overdue', 'pending', 'all']).optional(),
    status: z.enum(['PENDING', 'SCHEDULED', 'IN_PROGRESS', 'COMPLETED', 'MISSED', 'CANCELLED']).optional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).optional(),
    category: z.enum(['STUDY', 'ASSIGNMENT', 'PROJECT', 'PERSONAL', 'WORK', 'OTHER']).optional(),
    courseId: z.string().optional(),
    limit: z.number().int().positive().max(100).optional(),
  }).passthrough(),

  generateSchedule: z.object({
    startDate: z.string().optional(),
    endDate: z.string().optional(),
    days: z.number().int().positive().max(30).optional(),
    taskIds: z.array(z.string()).optional(),
  }).passthrough(),

  getSchedule: z.object({
    range: z.enum(['today', 'tomorrow', 'week', 'month']).optional(),
    startDate: z.string().optional(),
    endDate: z.string().optional(),
  }).passthrough(),

  createGoal: z.object({
    title: z.string().min(1, 'Title cannot be empty'),
    description: z.string().optional(),
    targetDate: z.string().optional(),
    courseId: z.string().optional(),
    autoDecompose: z.boolean().optional(),
  }),
  updateGoal: z.object({
    goalId: z.string().min(1, 'goalId is required'),
    title: z.string().min(1).optional(),
    description: z.string().optional(),
    targetDate: z.string().optional(),
    status: z.enum(['ACTIVE', 'COMPLETED', 'ARCHIVED']).optional(),
  }),
  deleteGoal: z.object({
    goalId: z.string().min(1, 'goalId is required'),
    confirmationToken: z.string().optional(),
  }),
  replanSchedule: z.object({
    reason: z.string().optional(),
  }),
  decomposeGoal: z.object({
    goalId: z.string().min(1, 'goalId is required'),
    autoCreateTasks: z.boolean().optional(),
  }),
  plan_goal: z.object({
    goalId: z.string().min(1, 'goalId is required'),
    autoSchedule: z.boolean().optional(),
    targetDate: z.string().optional(),
  }).passthrough(),
  get_goal_progress: z.object({
    goalId: z.string().min(1, 'goalId is required'),
  }).passthrough(),
  rememberUserPreference: z.object({
    key: z.string().min(1, 'Key cannot be empty'),
    value: z.string().min(1, 'Value cannot be empty'),
    category: z.string().optional(),
  }),
  forgetUserMemory: z.object({
    key: z.string().min(1, 'Key cannot be empty'),
    confirmationToken: z.string().optional(),
  }),
  proposeActions: z.object({
    actions: z
      .array(
        z.object({
          type: z.enum([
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
          ]),
          target: z
            .object({
              id: z.string().optional(),
              taskId: z.string().optional(),
              goalId: z.string().optional(),
              key: z.string().optional(),
              title: z.string().optional(),
            })
            .optional(),
          data: z.record(z.any()).optional(),
        }).passthrough()
      )
      .min(1, 'At least one action is required in a proposal'),
  }),
};

/**
 * Executes a tool against real PostgreSQL domain services.
 * Strictly scopes all operations to the authenticated userId.
 */
export async function executeAssistantTool(
  userId: string,
  toolName: string,
  rawArgs: Record<string, any>,
  sessionId?: string
): Promise<ToolExecutionResult> {
  const startTime = Date.now();
  let isSuccess = false;

  const normalizedName = normalizeToolName(toolName);
  const cleanArgs = normalizeToolArgs(normalizedName, rawArgs);

  try {
    // Validate tool arguments against Zod schema
    const schema = ToolSchemas[normalizedName] || ToolSchemas[toolName];
    if (schema) {
      const parsed = schema.safeParse(cleanArgs);
      if (!parsed.success) {
        const errorDetail = parsed.error.errors.map((e) => `${e.path.join('.')}: ${e.message}`).join(', ');
        return {
          success: false,
          error: `Invalid arguments for tool "${toolName}": ${errorDetail}`,
          errorCode: 'INVALID_ARGUMENTS',
          errorDetail: {
            code: 'INVALID_ARGUMENTS',
            message: `Invalid arguments for tool "${toolName}": ${errorDetail}`,
          },
        };
      }
    }

    const args = cleanArgs;
    let result: ToolExecutionResult;

    switch (normalizedName) {
      // --------------------------------------------------
      // READ-ONLY / HELPER TOOLS
      // --------------------------------------------------
      case 'getUserProfile': {
        const user = await UsersService.getUserById(userId);
        const prefs = await UsersService.getPreferences(userId);
        result = {
          success: true,
          data: {
            name: user.name,
            timezone: user.timezone,
            energyPattern: prefs?.energyPattern || 'MORNING_BIRD',
            workHoursStart: prefs?.workHoursStart || '09:00',
            workHoursEnd: prefs?.workHoursEnd || '17:00',
            workDays: prefs?.workDays || '1,2,3,4,5',
          },
        };
        break;
      }

      case 'getUserContext': {
        const prefs = await UsersService.getPreferences(userId);
        result = {
          success: true,
          data: prefs,
        };
        break;
      }

      case 'getProgress': {
        const user = await UsersService.getUserById(userId);
        const timezone = user.timezone || 'UTC';
        const todayBounds = getDateRangeBounds('today', new Date(), timezone);
        const weekBounds = getDateRangeBounds('week', new Date(), timezone);

        const [todayTasks, weekTasks] = await Promise.all([
          prisma.task.findMany({
            where: {
              userId,
              dueDate: { gte: todayBounds.start, lte: todayBounds.end },
            },
          }),
          prisma.task.findMany({
            where: {
              userId,
              dueDate: { gte: weekBounds.start, lte: weekBounds.end },
            },
          }),
        ]);

        const todayCompleted = todayTasks.filter((t) => t.status === TaskStatus.COMPLETED).length;
        const weekCompleted = weekTasks.filter((t) => t.status === TaskStatus.COMPLETED).length;

        result = {
          success: true,
          data: {
            todayTotal: todayTasks.length,
            todayCompleted,
            todayRemaining: todayTasks.length - todayCompleted,
            todayCompletionRate: todayTasks.length > 0 ? Math.round((todayCompleted / todayTasks.length) * 100) : 100,
            weekTotal: weekTasks.length,
            weekCompleted,
            weekCompletionRate: weekTasks.length > 0 ? Math.round((weekCompleted / weekTasks.length) * 100) : 100,
          },
        };
        break;
      }

      case 'getCourses': {
        const courses = await CoursesService.listCourses(userId);
        result = {
          success: true,
          data: courses,
        };
        break;
      }

      case 'getGoals': {
        const goals = await GoalsService.listGoals(userId);
        result = {
          success: true,
          data: goals,
        };
        break;
      }

      case 'getReflectionMetrics': {
        const metrics = await ReflectionService.getMetrics(userId, { range: args.range || 'week' });
        result = {
          success: true,
          data: metrics,
        };
        break;
      }

      case 'get_reflection': {
        const period = args.period === 'WEEKLY' ? 'WEEKLY' : 'DAILY';
        const reflection = await ReflectionService.computeReflection(userId, {
          period,
          startDate: args.startDate,
          endDate: args.endDate,
        });
        result = {
          success: true,
          data: reflection,
        };
        break;
      }

      case 'check_task_fit': {
        const task = await prisma.task.findFirstOrThrow({
          where: { id: args.taskId, userId, status: { in: ['PENDING', 'SCHEDULED'] } },
          select: { id: true, title: true },
        });
        const preview = await PlannerService.previewPlan(userId, {
          taskIds: [task.id], startDate: new Date().toISOString(), endDate: args.endDate, bufferMinutes: 10,
        });
        if (!preview.metadata.tasksConsidered) throw new Error('Task is no longer available');
        const gap = preview.unscheduledTasks.find(item => item.taskId === task.id);
        result = { success: true, data: {
          title: task.title, cutoff: args.endDate, unplacedMinutes: gap?.remainingMinutes ?? 0,
          reason: gap?.details, placements: preview.scheduleBlocks,
        } };
        break;
      }
      case 'get_planning_risks': {
        const { ProactivePlanningService } = await import('../proactive/proactive.service.js');
        const analysis = await ProactivePlanningService.analyzePlanningRisks(userId, {
          startDate: args.startDate,
          endDate: args.endDate,
          severityFilter: args.severity,
        });
        result = {
          success: true,
          data: analysis,
        };
        break;
      }

      case 'getMemories': {
        const memories = await AssistantMemoryService.getMemories(userId, args.category);
        result = {
          success: true,
          data: memories,
        };
        break;
      }

      // --------------------------------------------------
      // PHASE 3 CORE TASK & SCHEDULER TOOLS
      // --------------------------------------------------
      case 'create_task': {
        const duration = args.estimatedDurationMinutes || 30;
        let deadlineDate: Date | null = null;
        if (args.deadline) {
          deadlineDate = new Date(args.deadline);
          if (isNaN(deadlineDate.getTime())) {
            return {
              success: false,
              error: 'Invalid deadline format',
              errorCode: 'INVALID_DATE',
              errorDetail: { code: 'INVALID_DATE', message: 'Invalid deadline format' },
            };
          }
        }

        // Validate prerequisite tasks belong to authenticated user
        if (args.prerequisiteTaskIds && args.prerequisiteTaskIds.length > 0) {
          const prereqs = await prisma.task.findMany({
            where: { id: { in: args.prerequisiteTaskIds }, userId },
          });
          if (prereqs.length !== args.prerequisiteTaskIds.length) {
            return {
              success: false,
              error: 'One or more prerequisite tasks not found or unauthorized',
              errorCode: 'UNAUTHORIZED_TASK',
              errorDetail: { code: 'UNAUTHORIZED_TASK', message: 'One or more prerequisite tasks not found or belong to another user' },
            };
          }
        }

        const category = (args.category as TaskCategory) || TaskCategory.OTHER;
        const created = await TasksService.createTask(userId, {
          title: args.title,
          description: args.description,
          category,
          priority: (args.priority as TaskPriority) || TaskPriority.MEDIUM,
          estimatedDuration: duration,
          estimatedDurationMinutes: duration,
          deadline: deadlineDate ? deadlineDate.toISOString() : undefined,
          dueDate: deadlineDate ? deadlineDate.toISOString() : undefined,
          preferredTime: (args.preferredTime as PreferredTime) || PreferredTime.ANY,
          difficulty: (args.difficulty as TaskDifficulty) || TaskDifficulty.MEDIUM,
          courseId: args.courseId,
          prerequisiteIds: args.prerequisiteTaskIds,
        });

        result = {
          success: true,
          data: created,
          actionCard: {
            id: `act_${Date.now()}`,
            title: `Created Task: "${created.title}"`,
            whatChanged: `Added ${created.estimatedDurationMinutes}m ${created.category} task with ${created.priority} priority.`,
            whyItChanged: 'Created via Nivi AI interaction.',
            whatIsAffected: 'Added to your tasks workspace.',
            applied: true,
          },
        };
        break;
      }

      case 'update_task': {
        const existing = await prisma.task.findUnique({ where: { id: args.taskId } });
        if (!existing) {
          return {
            success: false,
            error: 'Task not found',
            errorCode: 'TASK_NOT_FOUND',
            errorDetail: { code: 'TASK_NOT_FOUND', message: `Task with ID ${args.taskId} not found` },
            actionCard: {
              id: `act_${Date.now()}`,
              title: 'Task Not Found',
              whatChanged: 'No changes were applied.',
              whyItChanged: `Task with ID ${args.taskId} not found.`,
              whatIsAffected: 'None',
              applied: false,
            },
          };
        }
        if (existing.userId !== userId) {
          return {
            success: false,
            error: 'Unauthorized task access',
            errorCode: 'UNAUTHORIZED_TASK',
            errorDetail: { code: 'UNAUTHORIZED_TASK', message: 'You do not have permission to update this task' },
            actionCard: {
              id: `act_${Date.now()}`,
              title: 'Unauthorized Action',
              whatChanged: 'No changes were applied.',
              whyItChanged: 'Permission denied for this task.',
              whatIsAffected: 'None',
              applied: false,
            },
          };
        }

        if (args.deadline && isNaN(new Date(args.deadline).getTime())) {
          return {
            success: false,
            error: 'Invalid deadline format',
            errorCode: 'INVALID_DATE',
            errorDetail: { code: 'INVALID_DATE', message: 'Invalid deadline format' },
            actionCard: {
              id: `act_${Date.now()}`,
              title: 'Invalid Date Format',
              whatChanged: 'No changes were applied.',
              whyItChanged: 'The specified deadline is not a valid date format.',
              whatIsAffected: 'None',
              applied: false,
            },
          };
        }

        const updated = await TasksService.updateTask(userId, args.taskId, {
          title: args.title,
          description: args.description,
          category: args.category as TaskCategory,
          priority: args.priority as TaskPriority,
          status: args.status as TaskStatus,
          estimatedDuration: args.estimatedDurationMinutes,
          estimatedDurationMinutes: args.estimatedDurationMinutes,
          deadline: args.deadline,
          dueDate: args.deadline,
          preferredTime: args.preferredTime as PreferredTime,
          difficulty: args.difficulty as TaskDifficulty,
          prerequisiteIds: args.prerequisiteTaskIds,
          courseId: args.courseId,
        });

        result = {
          success: true,
          data: updated,
          actionCard: {
            id: `act_${Date.now()}`,
            title: `Updated Task: "${updated.title}"`,
            whatChanged: `Modified task details.`,
            whyItChanged: 'Requested update in conversation.',
            whatIsAffected: 'Task list and calendar schedule.',
            applied: true,
          },
        };
        break;
      }

      case 'delete_task': {
        const existing = await prisma.task.findUnique({ where: { id: args.taskId } });
        if (!existing) {
          return {
            success: false,
            error: 'Task not found',
            errorCode: 'TASK_NOT_FOUND',
            errorDetail: { code: 'TASK_NOT_FOUND', message: `Task with ID ${args.taskId} not found` },
            actionCard: {
              id: `act_${Date.now()}`,
              title: 'Task Not Found',
              whatChanged: 'No changes were applied.',
              whyItChanged: `Task with ID ${args.taskId} not found.`,
              whatIsAffected: 'None',
              applied: false,
            },
          };
        }
        if (existing.userId !== userId) {
          return {
            success: false,
            error: 'Unauthorized task access',
            errorCode: 'UNAUTHORIZED_TASK',
            errorDetail: { code: 'UNAUTHORIZED_TASK', message: 'You do not have permission to delete this task' },
            actionCard: {
              id: `act_${Date.now()}`,
              title: 'Unauthorized Action',
              whatChanged: 'No changes were applied.',
              whyItChanged: 'Permission denied for this task.',
              whatIsAffected: 'None',
              applied: false,
            },
          };
        }

        const deleted = await TasksService.deleteTask(userId, args.taskId);
        result = {
          success: true,
          data: deleted,
          actionCard: {
            id: `act_${Date.now()}`,
            title: `Task Deleted: "${existing.title}"`,
            whatChanged: `Permanently removed task "${existing.title}" from workspace.`,
            whyItChanged: 'User confirmed task deletion.',
            whatIsAffected: 'Workspace task queue and calendar slots.',
            applied: true,
          },
        };
        break;
      }

      case 'deleteTask': {
        const existing = await prisma.task.findUnique({ where: { id: args.taskId } });
        if (!existing) {
          return {
            success: false,
            error: 'Task not found',
            errorCode: 'TASK_NOT_FOUND',
            errorDetail: { code: 'TASK_NOT_FOUND', message: `Task with ID ${args.taskId} not found` },
            actionCard: {
              id: `act_${Date.now()}`,
              title: 'Task Not Found',
              whatChanged: 'No changes were applied.',
              whyItChanged: `Task with ID ${args.taskId} not found.`,
              whatIsAffected: 'None',
              applied: false,
            },
          };
        }
        if (existing.userId !== userId) {
          return {
            success: false,
            error: 'Unauthorized task access',
            errorCode: 'UNAUTHORIZED_TASK',
            errorDetail: { code: 'UNAUTHORIZED_TASK', message: 'You do not have permission to delete this task' },
            actionCard: {
              id: `act_${Date.now()}`,
              title: 'Unauthorized Action',
              whatChanged: 'No changes were applied.',
              whyItChanged: 'Permission denied for this task.',
              whatIsAffected: 'None',
              applied: false,
            },
          };
        }

        const isConfirmed = validateConfirmationToken(userId, 'deleteTask', args.taskId, args.confirmationToken);
        if (!isConfirmed) {
          const token = createConfirmationToken(userId, 'deleteTask', args.taskId);
          result = {
            success: false,
            requiresConfirmation: true,
            confirmationToken: token,
            error: `Confirmation required to permanently delete task "${existing.title}". To proceed, use confirmation token "${token}".`,
            errorCode: 'CONFIRMATION_REQUIRED',
            errorDetail: { code: 'CONFIRMATION_REQUIRED', message: 'Confirmation required to delete task' },
            actionCard: {
              id: `confirm_${Date.now()}`,
              title: `Confirm Deletion: "${existing.title}"`,
              whatChanged: `Pending deletion of task "${existing.title}".`,
              whyItChanged: 'Destructive action requires explicit user confirmation.',
              whatIsAffected: 'Task will be permanently removed from your workspace.',
              applied: false,
              requiresConfirmation: true,
              confirmationToken: token,
              actionType: 'deleteTask',
              targetId: args.taskId,
            },
          };
          break;
        }

        const deleted = await TasksService.deleteTask(userId, args.taskId);
        result = {
          success: true,
          data: deleted,
          actionCard: {
            id: `act_${Date.now()}`,
            title: `Task Deleted: "${existing.title}"`,
            whatChanged: `Permanently removed task "${existing.title}" from workspace.`,
            whyItChanged: 'User confirmed task deletion.',
            whatIsAffected: 'Workspace task queue and calendar slots.',
            applied: true,
          },
        };
        break;
      }

      case 'complete_task': {
        const existing = await prisma.task.findUnique({
          where: { id: args.taskId },
          include: { prerequisites: true },
        });
        if (!existing) {
          return {
            success: false,
            error: 'Task not found',
            errorCode: 'TASK_NOT_FOUND',
            errorDetail: { code: 'TASK_NOT_FOUND', message: `Task with ID ${args.taskId} not found` },
            actionCard: {
              id: `act_${Date.now()}`,
              title: 'Task Not Found',
              whatChanged: 'No changes were applied.',
              whyItChanged: `Task with ID ${args.taskId} not found.`,
              whatIsAffected: 'None',
              applied: false,
            },
          };
        }
        if (existing.userId !== userId) {
          return {
            success: false,
            error: 'Unauthorized task access',
            errorCode: 'UNAUTHORIZED_TASK',
            errorDetail: { code: 'UNAUTHORIZED_TASK', message: 'You do not have permission to complete this task' },
            actionCard: {
              id: `act_${Date.now()}`,
              title: 'Unauthorized Action',
              whatChanged: 'No changes were applied.',
              whyItChanged: 'Permission denied for this task.',
              whatIsAffected: 'None',
              applied: false,
            },
          };
        }

        // Check if prerequisites are completed
        const uncompleted = existing.prerequisites?.find((p) => p.status !== TaskStatus.COMPLETED);
        if (uncompleted) {
          return {
            success: false,
            error: `Cannot complete task: prerequisite "${uncompleted.title}" is not completed.`,
            errorCode: 'DEPENDENCY_NOT_COMPLETED',
            errorDetail: {
              code: 'DEPENDENCY_NOT_COMPLETED',
              message: `Cannot complete task: prerequisite "${uncompleted.title}" is not completed.`,
            },
            actionCard: {
              id: `act_${Date.now()}`,
              title: 'Prerequisite Not Met',
              whatChanged: 'No changes were applied.',
              whyItChanged: `Prerequisite "${uncompleted.title}" is not completed.`,
              whatIsAffected: 'Task status unchanged.',
              applied: false,
            },
          };
        }

        const completed = await TasksService.completeTask(userId, args.taskId, {
          actualDurationMinutes: args.actualDurationMinutes,
        });

        result = {
          success: true,
          data: completed,
          actionCard: {
            id: `act_${Date.now()}`,
            title: `Completed: "${completed.task?.title || existing.title}"`,
            whatChanged: `Marked task as COMPLETED (${completed.task?.actualDurationMinutes || existing.estimatedDurationMinutes}m logged).`,
            whyItChanged: 'Completed via Nivi AI instruction.',
            whatIsAffected: 'Task status and reflection metrics.',
            applied: true,
          },
        };
        break;
      }

      case 'get_tasks': {
        const user = await UsersService.getUserById(userId);
        const timezone = user?.timezone || 'UTC';
        const range = args.range as string | undefined;

        let dueDateFrom: string | undefined;
        let dueDateTo: string | undefined;
        let statusFilter = args.status ? (args.status as TaskStatus) : undefined;

        if (range === 'today') {
          const bounds = getDateRangeBounds('today', new Date(), timezone);
          dueDateFrom = bounds.start.toISOString();
          dueDateTo = bounds.end.toISOString();
        } else if (range === 'tomorrow') {
          const bounds = getDateRangeBounds('tomorrow', new Date(), timezone);
          dueDateFrom = bounds.start.toISOString();
          dueDateTo = bounds.end.toISOString();
        } else if (range === 'week') {
          const bounds = getDateRangeBounds('week', new Date(), timezone);
          dueDateFrom = bounds.start.toISOString();
          dueDateTo = bounds.end.toISOString();
        } else if (range === 'overdue') {
          const bounds = getDateRangeBounds('today', new Date(), timezone);
          dueDateTo = bounds.start.toISOString();
          if (!statusFilter) statusFilter = TaskStatus.PENDING;
        } else if (range === 'pending') {
          statusFilter = TaskStatus.PENDING;
        }

        const taskQueryResult = await TasksService.listTasks(userId, {
          status: statusFilter,
          priority: args.priority as TaskPriority | undefined,
          category: args.category as TaskCategory | undefined,
          courseId: args.courseId,
          dueDateFrom,
          dueDateTo,
          limit: args.limit || 30,
        });

        result = {
          success: true,
          data: taskQueryResult.tasks,
        };
        break;
      }

      case 'generate_schedule': {
        const startDate = new Date(args.startDate);
        const endDate = new Date(args.endDate);

        if (isNaN(startDate.getTime()) || isNaN(endDate.getTime())) {
          return {
            success: false,
            error: 'Invalid startDate or endDate format. Must be ISO 8601 string.',
            errorCode: 'INVALID_DATE',
            errorDetail: { code: 'INVALID_DATE', message: 'Invalid startDate or endDate format. Must be ISO 8601 string.' },
          };
        }

        if (endDate <= startDate) {
          return {
            success: false,
            error: 'endDate must be strictly after startDate',
            errorCode: 'INVALID_ARGUMENTS',
            errorDetail: { code: 'INVALID_ARGUMENTS', message: 'endDate must be strictly after startDate' },
          };
        }

        try {
          const plan = await PlannerService.generatePlan(userId, {
            startDate: startDate.toISOString(),
            endDate: endDate.toISOString(),
            taskIds: args.taskIds,
            bufferMinutes: args.bufferMinutes !== undefined ? args.bufferMinutes : 10,
          });

          const summary = `Scheduled ${plan.metadata.tasksScheduled} of ${plan.metadata.tasksConsidered} task(s) (${plan.metadata.totalScheduledMinutes} mins).`;
          result = {
            success: true,
            data: {
              ...plan,
              summary,
              createdBlocksCount: plan.createdBlocks?.length || plan.metadata?.tasksScheduled || 0,
            },
            actionCard: {
              id: `act_${Date.now()}`,
              title: 'Deterministic Schedule Generated',
              whatChanged: `Placed ${plan.createdBlocks?.length || 0} task blocks into your calendar.`,
              whyItChanged: summary,
              whatIsAffected: `${plan.createdBlocks?.length || 0} schedule blocks updated.`,
              applied: true,
            },
          };
        } catch (err: any) {
          return {
            success: false,
            error: err.message || 'Scheduler failed to generate plan',
            errorCode: 'SCHEDULER_ERROR',
            errorDetail: { code: 'SCHEDULER_ERROR', message: err.message || 'Scheduler failed to generate plan' },
          };
        }
        break;
      }

      case 'get_schedule': {
        const user = await UsersService.getUserById(userId);
        const timezone = user?.timezone || 'UTC';

        let start: Date;
        let end: Date;

        if (args.startDate && args.endDate) {
          start = new Date(args.startDate);
          end = new Date(args.endDate);
          if (isNaN(start.getTime()) || isNaN(end.getTime())) {
            return {
              success: false,
              error: 'Invalid startDate or endDate format',
              errorCode: 'INVALID_DATE',
              errorDetail: { code: 'INVALID_DATE', message: 'Invalid startDate or endDate format' },
            };
          }
        } else {
          const range = (args.range || 'today') as any;
          const bounds = getDateRangeBounds(range, new Date(), timezone);
          start = bounds.start;
          end = bounds.end;
        }

        const blocks = await prisma.scheduleBlock.findMany({
          where: {
            userId,
            startTime: { lt: end },
            endTime: { gt: start },
          },
          include: {
            task: {
              select: {
                id: true,
                title: true,
                priority: true,
                status: true,
                category: true,
                estimatedDurationMinutes: true,
              },
            },
          },
          orderBy: { startTime: 'asc' },
        });

        result = {
          success: true,
          data: blocks,
        };
        break;
      }

      case 'get_calendar_events': {
        if (args.startDate && isNaN(new Date(args.startDate).getTime())) {
          return {
            success: false,
            error: 'Invalid startDate format',
            errorCode: 'INVALID_DATE',
            errorDetail: { code: 'INVALID_DATE', message: 'Invalid startDate format' },
          };
        }
        if (args.endDate && isNaN(new Date(args.endDate).getTime())) {
          return {
            success: false,
            error: 'Invalid endDate format',
            errorCode: 'INVALID_DATE',
            errorDetail: { code: 'INVALID_DATE', message: 'Invalid endDate format' },
          };
        }

        const events = await CalendarService.listEvents(userId, {
          startDate: args.startDate,
          endDate: args.endDate,
          eventType: args.eventType as CalendarEventType,
        });

        result = {
          success: true,
          data: events,
        };
        break;
      }

      case 'reschedule_task': {
        const existing = await prisma.task.findUnique({ where: { id: args.taskId } });
        if (!existing) {
          return {
            success: false,
            error: 'Task not found',
            errorCode: 'TASK_NOT_FOUND',
            errorDetail: { code: 'TASK_NOT_FOUND', message: `Task with ID ${args.taskId} not found` },
          };
        }
        if (existing.userId !== userId) {
          return {
            success: false,
            error: 'Unauthorized task access',
            errorCode: 'UNAUTHORIZED_TASK',
            errorDetail: { code: 'UNAUTHORIZED_TASK', message: 'You do not have permission to reschedule this task' },
          };
        }

        let targetStart: Date;
        let targetEnd: Date;
        if (/^\d{4}-\d{2}-\d{2}$/.test(args.targetDate)) {
          targetStart = new Date(`${args.targetDate}T00:00:00.000Z`);
          targetEnd = new Date(`${args.targetDate}T23:59:59.999Z`);
        } else {
          const parsed = new Date(args.targetDate);
          if (isNaN(parsed.getTime())) {
            return {
              success: false,
              error: 'Invalid targetDate format. Must be ISO string or YYYY-MM-DD.',
              errorCode: 'INVALID_DATE',
              errorDetail: { code: 'INVALID_DATE', message: 'Invalid targetDate format' },
            };
          }
          targetStart = new Date(parsed);
          targetStart.setUTCHours(0, 0, 0, 0);
          targetEnd = new Date(parsed);
          targetEnd.setUTCHours(23, 59, 59, 999);
        }

        // 1. Remove existing non-locked schedule blocks for this task
        await prisma.scheduleBlock.deleteMany({
          where: { taskId: args.taskId, userId, isLocked: false },
        });

        // 2. Optionally update preferredTime and reset status to PENDING
        const updateData: any = { status: TaskStatus.PENDING };
        if (args.targetTimeOfDay) {
          updateData.preferredTime = args.targetTimeOfDay as PreferredTime;
        }
        if (existing.deadline && existing.deadline < targetEnd) {
          updateData.deadline = targetEnd;
        }
        await prisma.task.update({
          where: { id: args.taskId },
          data: updateData,
        });

        // 3. Call PlannerService.generatePlan with window spanning targetDate
        let plan;
        try {
          plan = await PlannerService.generatePlan(userId, {
            startDate: targetStart.toISOString(),
            endDate: targetEnd.toISOString(),
            taskIds: [args.taskId],
            bufferMinutes: 10,
          });
        } catch (err: any) {
          return {
            success: false,
            error: err.message || 'Scheduler error during reschedule',
            errorCode: 'SCHEDULER_ERROR',
            errorDetail: { code: 'SCHEDULER_ERROR', message: err.message || 'Scheduler error during reschedule' },
          };
        }

        const placedBlock = plan.createdBlocks?.find((b: any) => b.taskId === args.taskId);
        if (!placedBlock) {
          return {
            success: false,
            error: `No available time slot found to reschedule task "${existing.title}" on ${args.targetDate}.`,
            errorCode: 'NO_AVAILABLE_TIME',
            errorDetail: {
              code: 'NO_AVAILABLE_TIME',
              message: `No available time slot found to reschedule task "${existing.title}" on ${args.targetDate}.`,
            },
          };
        }

        const refreshedTask = await prisma.task.findUnique({ where: { id: args.taskId } });
        const summary = `Scheduled ${plan.metadata.tasksScheduled} of ${plan.metadata.tasksConsidered} task(s) (${plan.metadata.totalScheduledMinutes} mins).`;
        result = {
          success: true,
          data: {
            task: refreshedTask,
            scheduledBlock: placedBlock,
            summary,
          },
          actionCard: {
            id: `act_${Date.now()}`,
            title: `Rescheduled Task: "${existing.title}"`,
            whatChanged: `Moved to ${placedBlock.startTime.toISOString()} - ${placedBlock.endTime.toISOString()}.`,
            whyItChanged: 'Rescheduled via Nivi AI.',
            whatIsAffected: 'Calendar schedule updated.',
            applied: true,
          },
        };
        break;
      }

      case 'lock_schedule_block': {
        const block = await prisma.scheduleBlock.findUnique({ where: { id: args.blockId } });
        if (!block) {
          return {
            success: false,
            error: 'Schedule block not found',
            errorCode: 'TASK_NOT_FOUND',
            errorDetail: { code: 'TASK_NOT_FOUND', message: `Schedule block ${args.blockId} not found` },
          };
        }
        if (block.userId !== userId) {
          return {
            success: false,
            error: 'Unauthorized schedule block access',
            errorCode: 'UNAUTHORIZED_TASK',
            errorDetail: { code: 'UNAUTHORIZED_TASK', message: 'You do not have permission to lock this schedule block' },
          };
        }

        const updated = await prisma.scheduleBlock.update({
          where: { id: args.blockId },
          data: { isLocked: true },
        });

        result = {
          success: true,
          data: updated,
          actionCard: {
            id: `act_${Date.now()}`,
            title: `Locked Block: "${block.title}"`,
            whatChanged: 'Schedule block is now locked and protected from replanning.',
            whyItChanged: 'User requested block lock.',
            whatIsAffected: 'Schedule block fixed in calendar.',
            applied: true,
          },
        };
        break;
      }

      case 'unlock_schedule_block': {
        const block = await prisma.scheduleBlock.findUnique({ where: { id: args.blockId } });
        if (!block) {
          return {
            success: false,
            error: 'Schedule block not found',
            errorCode: 'TASK_NOT_FOUND',
            errorDetail: { code: 'TASK_NOT_FOUND', message: `Schedule block ${args.blockId} not found` },
          };
        }
        if (block.userId !== userId) {
          return {
            success: false,
            error: 'Unauthorized schedule block access',
            errorCode: 'UNAUTHORIZED_TASK',
            errorDetail: { code: 'UNAUTHORIZED_TASK', message: 'You do not have permission to unlock this schedule block' },
          };
        }

        const updated = await prisma.scheduleBlock.update({
          where: { id: args.blockId },
          data: { isLocked: false },
        });

        result = {
          success: true,
          data: updated,
          actionCard: {
            id: `act_${Date.now()}`,
            title: `Unlocked Block: "${block.title}"`,
            whatChanged: 'Schedule block is now flexible and can be replanned.',
            whyItChanged: 'User requested block unlock.',
            whatIsAffected: 'Schedule block flexible in calendar.',
            applied: true,
          },
        };
        break;
      }

      case 'get_planning_context': {
        const user = await prisma.user.findUnique({
          where: { id: userId },
          select: { id: true, name: true, timezone: true, energyPattern: true },
        });
        const prefs = await prisma.userPreferences.findUnique({
          where: { userId },
        });

        const now = new Date();
        const startDate = args.startDate ? new Date(args.startDate) : now;
        const endDate = args.endDate ? new Date(args.endDate) : new Date(now.getTime() + 7 * 24 * 3600 * 1000);

        const [tasks, availability, calendarEvents, scheduleBlocks] = await Promise.all([
          prisma.task.findMany({
            where: {
              userId,
              status: { in: [TaskStatus.PENDING, TaskStatus.SCHEDULED, TaskStatus.IN_PROGRESS] },
            },
            include: {
              course: { select: { id: true, name: true, code: true } },
              prerequisites: { select: { id: true, title: true, status: true } },
            },
            orderBy: [{ deadline: 'asc' }, { priority: 'desc' }],
          }),
          prisma.availability.findMany({
            where: { userId },
            orderBy: [{ dayOfWeek: 'asc' }, { startTime: 'asc' }],
          }),
          prisma.calendarEvent.findMany({
            where: {
              userId,
              startTime: { lt: endDate },
              endTime: { gt: startDate },
            },
            orderBy: { startTime: 'asc' },
          }),
          prisma.scheduleBlock.findMany({
            where: {
              userId,
              startTime: { lt: endDate },
              endTime: { gt: startDate },
            },
            include: {
              task: { select: { id: true, title: true, priority: true } },
            },
            orderBy: { startTime: 'asc' },
          }),
        ]);

        result = {
          success: true,
          data: {
            user,
            preferences: prefs,
            planningWindow: { startDate: startDate.toISOString(), endDate: endDate.toISOString() },
            tasks,
            availability,
            calendarEvents,
            scheduleBlocks,
          },
        };
        break;
      }

      // --------------------------------------------------
      // PROPOSAL TOOL (NIVI USER-CONFIRMED CRUD)
      // --------------------------------------------------
      case 'proposeActions': {
        const actions = args.actions;
        if (!Array.isArray(actions) || actions.length === 0) {
          result = {
            success: false,
            error: 'At least one action is required in a proposal.',
            errorCode: 'INVALID_ARGUMENTS',
            errorDetail: { code: 'INVALID_ARGUMENTS', message: 'At least one action is required in a proposal.' },
          };
          break;
        }

        const proposalResult = await AssistantProposalService.createProposal(userId, sessionId, actions);
        const actionCard = {
          id: proposalResult.proposal.id,
          title: 'Confirm Changes',
          whatChanged: proposalResult.actions.map(
            (a) => `${a.displaySummary.operation} ${a.displaySummary.entityType}: ${a.displaySummary.title}`
          ),
          whyItChanged: 'User requested planner changes',
          whatIsAffected: `${proposalResult.actions.length} planner item(s)`,
          applied: false,
          requiresConfirmation: true,
          confirmationToken: proposalResult.confirmationToken,
          proposalId: proposalResult.proposal.id,
          hasDeletions: proposalResult.hasDeletions,
          actions: proposalResult.actions,
        };

        result = {
          success: true,
          requiresConfirmation: true,
          confirmationToken: proposalResult.confirmationToken,
          actionCard,
          data: {
            proposalId: proposalResult.proposal.id,
            confirmationToken: proposalResult.confirmationToken,
            actionsCount: proposalResult.actions.length,
            requiresConfirmation: true,
            hasDeletions: proposalResult.hasDeletions,
            supersededCount: proposalResult.supersededCount,
            message:
              'Your changes are ready to review. Confirm to apply them or cancel to leave your plan as it is.',
          },
        };
        break;
      }

      // --------------------------------------------------
      // GOAL & MEMORY TOOLS
      // --------------------------------------------------
      case 'createGoal': {
        const goal = await GoalsService.createGoal(userId, {
          title: args.title,
          description: args.description,
          targetDate: args.targetDate,
          courseId: args.courseId,
          autoDecompose: args.autoDecompose,
        });

        result = {
          success: true,
          data: goal,
          actionCard: {
            id: `act_${Date.now()}`,
            title: `Created Goal: "${goal.goal.title}"`,
            whatChanged: `Added goal with target ${goal.goal.targetDate || 'open'}.`,
            whyItChanged: 'Created via Nivi AI.',
            whatIsAffected: 'Goals overview.',
            applied: true,
          },
        };
        break;
      }

      case 'updateGoal': {
        const updated = await GoalsService.updateGoal(userId, args.goalId, {
          title: args.title,
          description: args.description,
          targetDate: args.targetDate,
          status: args.status,
        });

        result = {
          success: true,
          data: updated,
          actionCard: {
            id: `act_${Date.now()}`,
            title: `Updated Goal: "${updated.title}"`,
            whatChanged: `Goal status/target updated.`,
            whyItChanged: 'Requested in conversation.',
            whatIsAffected: 'Goal milestones.',
            applied: true,
          },
        };
        break;
      }

      case 'deleteGoal': {
        const goal = await GoalsService.getGoalById(userId, args.goalId);
        const isConfirmed = validateConfirmationToken(userId, 'deleteGoal', args.goalId, args.confirmationToken);

        if (!isConfirmed) {
          const token = createConfirmationToken(userId, 'deleteGoal', args.goalId);
          result = {
            success: false,
            requiresConfirmation: true,
            confirmationToken: token,
            error: `Confirmation required to permanently delete goal "${goal.title}". To proceed, use confirmation token "${token}".`,
            errorCode: 'CONFIRMATION_REQUIRED',
            errorDetail: { code: 'CONFIRMATION_REQUIRED', message: `Confirmation required to delete goal` },
            actionCard: {
              id: `confirm_${Date.now()}`,
              title: `Confirm Deletion: "${goal.title}"`,
              whatChanged: `Pending deletion of goal "${goal.title}".`,
              whyItChanged: 'Destructive action requires explicit user confirmation.',
              whatIsAffected: 'Goal will be removed. Subtasks are unlinked and preserved as standalone.',
              applied: false,
              requiresConfirmation: true,
              confirmationToken: token,
              actionType: 'deleteGoal',
              targetId: args.goalId,
            },
          };
          break;
        }

        const deleted = await GoalsService.deleteGoal(userId, args.goalId);
        result = {
          success: true,
          data: deleted,
          actionCard: {
            id: `act_${Date.now()}`,
            title: `Goal Deleted: "${goal.title}"`,
            whatChanged: `Removed goal "${goal.title}" from workspace.`,
            whyItChanged: 'User confirmed goal deletion.',
            whatIsAffected: 'Goal tracking.',
            applied: true,
          },
        };
        break;
      }

      case 'replanSchedule':
      case 'replan_schedule': {
        const triggerRaw = (args.trigger || 'MANUAL').toUpperCase();
        let triggerEnum: ReplanTrigger = ReplanTrigger.MANUAL;
        if (Object.values(ReplanTrigger).includes(triggerRaw as ReplanTrigger)) {
          triggerEnum = triggerRaw as ReplanTrigger;
        }

        try {
          const replanRes = await ReplanningService.replanSchedule(userId, {
            trigger: triggerEnum,
            startDate: args.startDate,
            endDate: args.endDate,
            taskId: args.taskId,
            scheduleBlockId: args.scheduleBlockId,
            reason: args.reason,
            actualDurationMinutes: args.actualDurationMinutes,
            bufferMinutes: args.bufferMinutes,
          });

          const summary = `Adaptive replan (${triggerEnum}): ${replanRes.changedBlocks.length} block(s) adjusted, ${replanRes.unscheduledTasks.length} task(s) unscheduled.`;
          result = {
            success: true,
            data: {
              ...replanRes,
              summary,
            },
            actionCard: {
              id: `act_${Date.now()}`,
              title: `Schedule Adapted (${triggerEnum})`,
              whatChanged: `Adjusted ${replanRes.changedBlocks.length} schedule block(s).`,
              whyItChanged: replanRes.replanEvent.reason,
              whatIsAffected: `${replanRes.changedBlocks.length} schedule blocks updated.`,
              applied: true,
            },
          };
        } catch (err: any) {
          return {
            success: false,
            error: err.message || 'Replanning failed',
            errorCode: err.code || 'REPLAN_NOT_POSSIBLE',
            errorDetail: {
              code: err.code || 'REPLAN_NOT_POSSIBLE',
              message: err.message || 'Replanning failed',
            },
          };
        }
        break;
      }

      case 'mark_task_missed': {
        try {
          const replanRes = await ReplanningService.replanSchedule(userId, {
            trigger: ReplanTrigger.MISSED_TASK,
            taskId: args.taskId,
            scheduleBlockId: args.scheduleBlockId,
            reason: args.reason || 'Session marked as missed by user.',
          });

          const summary = `Session marked as missed. Deterministic scheduler recovered remaining schedule (${replanRes.changedBlocks.length} blocks changed).`;
          result = {
            success: true,
            data: {
              ...replanRes,
              summary,
            },
            actionCard: {
              id: `act_${Date.now()}`,
              title: 'Missed Task Rescheduled',
              whatChanged: replanRes.unscheduledTasks.length ? 'Session marked missed. Work remains unplaced.' : 'Session marked missed. Review the updated schedule.',
              whyItChanged: replanRes.replanEvent.reason,
              whatIsAffected: `${replanRes.changedBlocks.length} schedule blocks updated.`,
              applied: true,
            },
          };
        } catch (err: any) {
          return {
            success: false,
            error: err.message || 'Mark missed failed',
            errorCode: err.code || 'REPLAN_NOT_POSSIBLE',
            errorDetail: {
              code: err.code || 'REPLAN_NOT_POSSIBLE',
              message: err.message || 'Mark missed failed',
            },
          };
        }
        break;
      }

      case 'decomposeGoal': {
        const decomp = await GoalsService.decomposeGoal(userId, args.goalId, args.autoCreateTasks !== false);
        result = {
          success: true,
          data: decomp,
          actionCard: {
            id: `act_${Date.now()}`,
            title: 'Goal Decomposed',
            whatChanged: `Generated ${decomp.drafts?.length || 0} tasks (${decomp.estimatedTotalHours} total hours).`,
            whyItChanged: decomp.summary,
            whatIsAffected: `${decomp.createdTasks?.length || 0} tasks saved to database.`,
            applied: true,
          },
        };
        break;
      }

      case 'plan_goal': {
        const planned = await GoalPlanningService.planGoal(userId, args.goalId, {
          autoSchedule: args.autoSchedule,
          targetDate: args.targetDate,
        });

        const statusMsg = planned.feasibilityStatus === 'FEASIBLE'
          ? 'Goal plan is FEASIBLE.'
          : planned.feasibilityStatus === 'AT_RISK'
          ? 'Goal plan is AT_RISK (capacity is tight).'
          : 'Goal plan is INFEASIBLE (insufficient capacity before deadline).';

        result = {
          success: true,
          data: planned,
          actionCard: {
            id: `act_${Date.now()}`,
            title: `Goal Planned: "${planned.goal.title}"`,
            whatChanged: `Decomposed into ${planned.tasks.length} tasks. Feasibility: ${planned.feasibilityStatus} (ratio: ${planned.feasibilityRatio.toFixed(2)}).`,
            whyItChanged: statusMsg,
            whatIsAffected: `${planned.scheduleBlocks.length} schedule block(s) generated/committed.`,
            applied: planned.scheduleCommitted,
          },
        };
        break;
      }

      case 'get_goal_progress': {
        const progress = await GoalPlanningService.getGoalProgress(userId, args.goalId);
        result = {
          success: true,
          data: progress,
        };
        break;
      }

      case 'rememberUserPreference': {
        const memory = await AssistantMemoryService.rememberPreference(
          userId,
          args.key,
          args.value,
          args.category || 'preference'
        );

        result = {
          success: true,
          data: memory,
          actionCard: {
            id: `act_${Date.now()}`,
            title: 'Preference Remembered',
            whatChanged: `Stored: ${memory.key.replace(/_/g, ' ')} = "${memory.value}".`,
            whyItChanged: 'Explicitly asked to remember.',
            whatIsAffected: 'Long-term Nivi AI memory.',
            applied: true,
          },
        };
        break;
      }

      case 'forgetUserMemory': {
        const isConfirmed = validateConfirmationToken(userId, 'forgetUserMemory', args.key, args.confirmationToken);

        if (!isConfirmed) {
          const token = createConfirmationToken(userId, 'forgetUserMemory', args.key);
          result = {
            success: false,
            requiresConfirmation: true,
            confirmationToken: token,
            error: `Confirmation required to remove memory "${args.key}". To proceed, use confirmation token "${token}".`,
            errorCode: 'CONFIRMATION_REQUIRED',
            errorDetail: { code: 'CONFIRMATION_REQUIRED', message: `Confirmation required to remove memory` },
            actionCard: {
              id: `confirm_${Date.now()}`,
              title: `Confirm Memory Removal: "${args.key}"`,
              whatChanged: `Pending removal of stored preference "${args.key}".`,
              whyItChanged: 'Destructive action requires explicit user confirmation.',
              whatIsAffected: 'Long-term Nivi AI memory.',
              applied: false,
              requiresConfirmation: true,
              confirmationToken: token,
              actionType: 'forgetUserMemory',
              targetId: args.key,
            },
          };
          break;
        }

        const res = await AssistantMemoryService.forgetMemory(userId, args.key);
        result = {
          success: true,
          data: res,
          actionCard: {
            id: `act_${Date.now()}`,
            title: 'Memory Removed',
            whatChanged: `Permanently removed stored preference "${args.key}".`,
            whyItChanged: 'User confirmed memory removal.',
            whatIsAffected: 'Long-term Nivi AI memory.',
            applied: true,
          },
        };
        break;
      }

      default:
        result = {
          success: false,
          error: `Unknown tool: ${toolName}`,
          errorCode: 'UNKNOWN_TOOL',
          errorDetail: {
            code: 'UNKNOWN_TOOL',
            message: `Unknown tool: ${toolName}`,
          },
        };
        break;
    }

    isSuccess = result.success;
    return result;
  } catch (err: any) {
    isSuccess = false;
    Logger.warn(`[AssistantTools] Tool execution failed: ${toolName}`);
    const message = err instanceof AppError ? err.message : 'The requested operation could not be completed.';
    const errorCode = err.code || (err.message?.includes('not found') ? 'TASK_NOT_FOUND' : 'DATABASE_ERROR');
    return {
      success: false,
      error: `Action "${toolName}" could not be completed: ${message}`,
      errorCode,
      errorDetail: {
        code: errorCode,
        message,
      },
    };
  } finally {
    // Honestly log the actual execution success status
    Logger.logAIRequest({
      timestamp: new Date().toISOString(),
      userId,
      prompt: `Tool: ${toolName}`,
      toolsSelected: [toolName],
      toolArguments: rawArgs,
      toolExecutionDurationMs: Date.now() - startTime,
      toolResultSuccess: isSuccess,
    });
  }
}

/**
 * Standardized tool executor wrapping executeAssistantTool into pure ToolResult.
 */
export class ToolExecutor {
  public static async execute(
    userId: string,
    toolName: string,
    rawArgs: Record<string, any>,
    sessionId?: string
  ): Promise<ToolResult> {
    const res = await executeAssistantTool(userId, toolName, rawArgs, sessionId);
    if (res.success) {
      return { success: true, data: res.data };
    }
    return {
      success: false,
      error: res.errorDetail || {
        code: res.errorCode || 'DATABASE_ERROR',
        message: res.error || 'Execution failed',
      },
    };
  }
}

