import { useMemo } from 'react';
import { goalsFixture, GoalsFixture, GoalPrimitive } from '../mocks/goals';
import { formatGoalReason } from '../lib/metis/formatters';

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

export interface UseGoalsDataReturn {
  status: GoalsDataStatus;
  data: DerivedGoalsData | null;
  error?: string;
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
  const nowDate = new Date(nowIso);
  const nowMidnight = new Date(nowDate.getFullYear(), nowDate.getMonth(), nowDate.getDate()).getTime();

  let allocatedSoFar = 0;

  return goals.map((goal) => {
    const remaining = Math.max(0, goal.totalEffortMinutes - goal.doneMinutes);
    const progressPercent =
      goal.totalEffortMinutes > 0
        ? Math.min(100, Math.round((goal.doneMinutes / goal.totalEffortMinutes) * 100))
        : 0;

    const dueDate = new Date(goal.dueIso);
    const dueMidnight = new Date(dueDate.getFullYear(), dueDate.getMonth(), dueDate.getDate()).getTime();
    const daysUntilDue = Math.round((dueMidnight - nowMidnight) / (1000 * 60 * 60 * 24));
    const weeksLeft = daysUntilDue / 7;

    const monthDayStr = new Intl.DateTimeFormat('en-US', {
      month: 'short',
      day: 'numeric',
      timeZone: 'America/Los_Angeles',
    }).format(dueDate);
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

/**
 * Data hook for GoalsPage, supporting dev simulation query param ?state=loading|empty|error.
 */
export function useGoalsData(): UseGoalsDataReturn {
  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const stateOverride = import.meta.env.DEV ? searchParams?.get('state') : null;

  const status: GoalsDataStatus = useMemo(() => {
    if (stateOverride === 'loading') return 'loading';
    if (stateOverride === 'empty') return 'empty';
    if (stateOverride === 'error') return 'error';
    return 'success';
  }, [stateOverride]);

  const data = useMemo(() => {
    if (status !== 'success') return null;
    return selectGoalsData(goalsFixture);
  }, [status]);

  return {
    status,
    data,
    error: status === 'error' ? 'Failed to synchronize goals from calibration engine.' : undefined,
  };
}

