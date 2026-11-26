import { useQuery } from '@tanstack/react-query';
import { z } from 'zod';
import { api } from '../lib/api';
import { useAuth } from '../hooks/useAuth';
import { goalsFixture, GoalsFixture, GoalPrimitive } from '../mocks/goals';
import { formatGoalReason, formatMinutesToHoursMinutes } from '../lib/metis/formatters';
import {
  parseCalendarParts,
  calendarDaysBetween,
} from '../lib/metis/calendarDays';

export type GoalVerdict = 'realistic' | 'at-risk' | 'not-realistic';

export interface DerivedGoal {
  id: string;
  title: string;
  totalEffortMinutes: number;
  doneMinutes: number;
  remainingMinutes: number;
  progressPercent: number;
  dueIso: string;
  dueDisplay: string;
  weeksLeft: number;
  neededPerWeek: number;
  room: number;
  verdict: GoalVerdict;
  verdictLabel: 'Realistic' | 'At risk' | 'Not realistic as set';
  verdictMark: 'dot' | 'triangle' | 'hatch';
  reasonLine: string;
}

export interface DerivedGoalsData {
  header: {
    title: string;
    subtitle: string;
  };
  goals: DerivedGoal[];
}

export type GoalsDataStatus = 'loading' | 'empty' | 'error' | 'success';

interface GoalCardData {
  id: string;
  title: string;
  dueDisplay: string;
  progressPercent: number | null;
  progressLabel?: string;
  verdictLabel: string;
  verdictMark?: DerivedGoal['verdictMark'];
  reasonLine: string;
}

interface UseGoalsDataReturn {
  status: GoalsDataStatus;
  data?: { header: DerivedGoalsData['header']; goals: GoalCardData[] };
  error?: string;
  retry?: () => void;
}

/**
 * Pure, unit-tested helper evaluating a list of goals against weekly focus capacity.
 * Goals are evaluated in strict priority order.
 *
 * Algorithm per AGENTS.md & REDESIGN_PLAN.md:
 * - progress = done / total
 * - weeksLeft = days until due / 7
 * - neededPerWeek = remaining / weeksLeft
 * - room = capacity - allocation of higher-priority goals (allocation = min(needed, room))
 * - verdict: "not-realistic" if needed > room; "at-risk" if needed / room > atRiskRatio; else "realistic".
 */
// PLACEHOLDER: replaced by the workload engine
export function evaluateGoals(
  goals: GoalPrimitive[],
  nowIso: string,
  capacityMinutes: number,
  atRiskRatio: number
): DerivedGoal[] {
  let allocatedSoFar = 0;

  return goals.map((goal) => {
    const remaining = Math.max(0, goal.totalEffortMinutes - goal.doneMinutes);
    const progressPercent =
      goal.totalEffortMinutes > 0
        ? Math.min(100, Math.round((goal.doneMinutes / goal.totalEffortMinutes) * 100))
        : 0;

    const daysUntilDue = calendarDaysBetween(nowIso, goal.dueIso);
    const weeksLeft = daysUntilDue / 7;

    const dueParts = parseCalendarParts(goal.dueIso);
    const monthDayStr = dueParts
      ? new Intl.DateTimeFormat('en-US', {
          month: 'short',
          day: 'numeric',
          timeZone: 'UTC',
        }).format(new Date(Date.UTC(dueParts.year, dueParts.month - 1, dueParts.day, 12, 0, 0)))
      : '';
    const dueDisplay = `Due ${monthDayStr}`;

    const room = Math.max(0, capacityMinutes - allocatedSoFar);

    let neededPerWeek: number;
    let verdict: GoalVerdict;
    let allocation: number;

    if (weeksLeft <= 0) {
      neededPerWeek = remaining > 0 ? Infinity : 0;
      verdict = 'not-realistic';
      allocation = 0;
    } else {
      neededPerWeek = remaining / weeksLeft;

      if (neededPerWeek > room) {
        verdict = 'not-realistic';
      } else if (room > 0 && neededPerWeek / room > atRiskRatio) {
        verdict = 'at-risk';
      } else {
        verdict = 'realistic';
      }

      allocation = Math.min(neededPerWeek, room);
    }

    allocatedSoFar += allocation;

    const verdictLabel: 'Realistic' | 'At risk' | 'Not realistic as set' =
      verdict === 'realistic'
        ? 'Realistic'
        : verdict === 'at-risk'
          ? 'At risk'
          : 'Not realistic as set';

    const verdictMark: 'dot' | 'triangle' | 'hatch' =
      verdict === 'realistic' ? 'dot' : verdict === 'at-risk' ? 'triangle' : 'hatch';

    const reasonLine = formatGoalReason(neededPerWeek, room, weeksLeft);

    return {
      id: goal.id,
      title: goal.title,
      totalEffortMinutes: goal.totalEffortMinutes,
      doneMinutes: goal.doneMinutes,
      remainingMinutes: remaining,
      progressPercent,
      dueIso: goal.dueIso,
      dueDisplay,
      weeksLeft,
      neededPerWeek,
      room,
      verdict,
      verdictLabel,
      verdictMark,
      reasonLine,
    };
  });
}

/**
 * Pure selector generating all derived Goals screen models.
 */
export function selectGoalsData(fixture: GoalsFixture): DerivedGoalsData {
  const evaluatedGoals = evaluateGoals(
    fixture.goals,
    fixture.mockNowIso,
    fixture.settings.weeklyGoalCapacityMinutes,
    fixture.settings.atRiskRatio
  );

  return {
    header: {
      title: 'Goals',
      subtitle: 'Metis checks each goal against your real capacity.',
    },
    goals: evaluatedGoals,
  };
}

const goalsList = z.array(z.object({
  id: z.string(),
  userId: z.string(),
  title: z.string(),
  targetDate: z.string().datetime({ offset: true }).nullish(),
  tasks: z.array(z.object({
    status: z.string(),
    estimatedDurationMinutes: z.number().int().nonnegative().nullish(),
  })),
}));

function liveGoalCard(goal: z.infer<typeof goalsList>[number], dates: Intl.DateTimeFormat): GoalCardData {
  const { tasks } = goal;
  const completed = tasks.filter(task => task.status === 'COMPLETED').length;
  const hasEstimates = tasks.length > 0 && tasks.every(task => task.estimatedDurationMinutes != null);
  const totalEstimate = tasks.reduce((sum, task) => sum + (task.estimatedDurationMinutes ?? 0), 0);

  return {
    id: goal.id,
    title: goal.title,
    dueDisplay: goal.targetDate ? `Due ${dates.format(new Date(goal.targetDate))}` : 'No target date',
    progressPercent: tasks.length ? Math.round(completed * 100 / tasks.length) : null,
    progressLabel: tasks.length ? `${completed} of ${tasks.length} tasks completed` : 'No tasks yet',
    verdictLabel: 'Capacity not assessed',
    reasonLine: hasEstimates ? `${formatMinutesToHoursMinutes(totalEstimate)} estimated work` : 'Estimated work unavailable',
  };
}

export function useGoalsData(): UseGoalsDataReturn {
  const { user, isLoading } = useAuth();
  const preview = import.meta.env.DEV &&
    String(import.meta.env.VITE_METIS_PREVIEW).trim().toLowerCase() === 'true' && !user;
  const userId = user?.id;
  const query = useQuery({
    queryKey: ['goals', 'directory', userId],
    enabled: Boolean(userId),
    retry: false,
    queryFn: async () => {
      const goals = goalsList.parse(await api.get<unknown>('/goals'));
      if (goals.some(goal => goal.userId !== userId)) {
        throw new Error('Goal ownership mismatch');
      }
      return goals;
    },
  });

  if (isLoading) return { status: 'loading' };
  if (preview) {
    const state = new URLSearchParams(window.location.search).get('state');
    if (state === 'loading' || state === 'empty') return { status: state };
    if (state === 'error') return {
      status: 'error',
      error: 'Unable to load preview goals.',
      retry: () => window.location.assign(window.location.pathname),
    };
    return { status: 'success', data: selectGoalsData(goalsFixture) };
  }

  if (!user) return { status: 'error', error: 'Sign in to view your goals.' };
  if (query.isError) return {
    status: 'error',
    error: 'Your goals could not be retrieved. Check your connection or sign in again.',
    retry: () => { void query.refetch(); },
  };
  if (!query.data) return { status: 'loading' };
  if (!query.data.length) return { status: 'empty' };

  const options: Intl.DateTimeFormatOptions = { month: 'short', day: 'numeric', year: 'numeric' };
  let dates: Intl.DateTimeFormat;
  try {
    dates = new Intl.DateTimeFormat('en-US', { ...options, timeZone: user.timezone || 'UTC' });
  } catch {
    dates = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' });
  }
  return {
    status: 'success',
    data: {
      header: { title: 'Goals', subtitle: 'Your goals, target dates, and task progress.' },
      goals: query.data.map(goal => liveGoalCard(goal, dates)),
    },
  };
}
