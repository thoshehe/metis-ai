import { useMemo } from 'react';
import { HomeFixture, HomeTaskPrimitive } from '../mocks/home';
import { usePlanStore, SettingsState } from './store';
import {
  formatMinutesToHoursMinutes,
  formatIsoTime,
  formatIsoDate,
  deriveSuggestionCopy,
} from '../lib/metis/formatters';
import { findFirstSlot } from '../lib/metis/findFirstSlot';

export type HomeDataStatus = 'loading' | 'empty' | 'error' | 'success';

export interface DerivedCurrentTask {
  id: string;
  ticketId: string;
  title: string;
  project: string;
  ticketDisplay: string;
  plannedFormatted: string;
  doneFormatted: string;
  leftFormatted: string;
  progressPercent: number;
}

export interface DerivedPlanRow {
  id: string;
  title: string;
  timeDisplay: string;
  statusDot: 'current' | 'risk' | 'scheduled';
  pushesPastTarget: boolean;
  tooltipText?: string;
  dateDisplay: string;
}

export interface DerivedHomeData {
  user: {
    greeting: string;
    name: string;
    greetingFull: string;
  };
  tasksLeftText: string;
  isAtRisk: boolean;
  bannerText: string;
  currentTask: DerivedCurrentTask | null;
  todayFocus: {
    doneFormatted: string;
    targetFormatted: string;
    summaryText: string;
    percent: number;
  };
  weekFocus: {
    label: string;
    ratioFormatted: string;
    percent: number;
  };
  monthFocus: {
    label: string;
    ratioFormatted: string;
    percent: number;
  };
  planRows: DerivedPlanRow[];
  suggestedAction: {
    id: string;
    title: string;
    description: string;
  } | null;
}

export interface UseHomeDataReturn {
  status: HomeDataStatus;
  data: DerivedHomeData | null;
  error?: string;
  onAcceptMove: () => void;
  onDismissSuggestion: () => void;
  onMarkComplete: (taskId: string) => void;
  onReset: () => void;
}

/**
 * Pure selector deriving display model from raw fixture primitives and mutable state.
 */
export function selectHomeData(
  fixture: HomeFixture,
  tasks: HomeTaskPrimitive[],
  suggestionDismissed: boolean,
  suggestionAccepted: boolean,
  settings?: SettingsState
): DerivedHomeData {
  const { user, targets, focusDoneSoFar } = fixture;
  const dailyTarget = settings ? settings.dailyFocusMinutes : targets.dailyFocusMinutes;
  const workDayCount = settings ? settings.workDays.length : 5;
  const weeklyTarget = settings ? settings.dailyFocusMinutes * workDayCount : targets.weeklyFocusMinutes;

  // Extra completed minutes for today from tasks whose doneMinutes grew beyond initial fixture
  const extraDoneMinutesToday = tasks.reduce((sum, task) => {
    const initial = fixture.tasks.find((t) => t.id === task.id);
    const initialDone = initial ? initial.doneMinutes : 0;
    const delta = Math.max(0, task.doneMinutes - initialDone);
    const isToday = task.startIso.startsWith('2024-10-24') || Boolean(initial?.startIso.startsWith('2024-10-24'));
    return isToday ? sum + delta : sum;
  }, 0);

  const todayDoneMinutes = focusDoneSoFar.todayMinutes + extraDoneMinutesToday;
  const weekDoneMinutes = focusDoneSoFar.weekMinutes + extraDoneMinutesToday;
  const monthDoneMinutes = focusDoneSoFar.monthMinutes + extraDoneMinutesToday;

  // 1. Identify tasks scheduled for today (Oct 24)
  const isTodayTask = (task: HomeTaskPrimitive) => {
    if (suggestionAccepted && fixture.suggestedAction && task.id === fixture.suggestedAction.targetTaskId) {
      return false;
    }
    return task.startIso.startsWith('2024-10-24');
  };
  const todayTasks = tasks.filter(isTodayTask);
  const remainingTodayTasks = todayTasks.filter((t) => t.status !== 'completed');

  // 2. Derive Current "Now" Task
  const currentTaskPrimitive =
    tasks.find((t) => t.status === 'in_progress') ||
    tasks.find((t) => t.status === 'scheduled');

  let derivedCurrentTask: DerivedCurrentTask | null = null;
  if (currentTaskPrimitive) {
    const planned = currentTaskPrimitive.plannedMinutes;
    const done = currentTaskPrimitive.doneMinutes;
    const left = Math.max(0, planned - done);
    const progressPercent = planned > 0 ? Math.min(100, Math.round((done / planned) * 100)) : 0;

    derivedCurrentTask = {
      id: currentTaskPrimitive.id,
      ticketId: currentTaskPrimitive.ticketId,
      title: currentTaskPrimitive.title,
      project: currentTaskPrimitive.project,
      ticketDisplay: `#${currentTaskPrimitive.ticketId} · ${currentTaskPrimitive.project}`,
      plannedFormatted: formatMinutesToHoursMinutes(planned),
      doneFormatted: formatMinutesToHoursMinutes(done),
      leftFormatted: formatMinutesToHoursMinutes(left),
      progressPercent,
    };
  }

  // 3. Compute remaining minutes & today's overage
  // Sprint remaining (86m) + Model Review if today (105m) = 191m
  const remainingMinutesToday = remainingTodayTasks.reduce((sum, t) => {
    return sum + Math.max(0, t.plannedMinutes - t.doneMinutes);
  }, 0);

  const projectedTotalToday = todayDoneMinutes + remainingMinutesToday;
  const rawOverageMinutes = Math.max(0, projectedTotalToday - dailyTarget);
  // If user accepted suggestion, today's schedule fits target (overage = 0)
  const overageMinutes = suggestionAccepted ? 0 : rawOverageMinutes;

  const targetFormatted = formatMinutesToHoursMinutes(dailyTarget);
  const overageFormatted = formatMinutesToHoursMinutes(overageMinutes);

  // Named setting fitToleranceMinutes (10m)
  const isWithinTolerance = overageMinutes <= (targets.fitToleranceMinutes ?? 10);
  const isAtRisk = !isWithinTolerance;

  const bannerText = isWithinTolerance
    ? `Today fits your plan: ${formatMinutesToHoursMinutes(projectedTotalToday)} of ${targetFormatted} target.`
    : `Today's plan runs ${overageFormatted} past your ${targetFormatted} focus target.`;

  // 4. Today / Week / Month focus blocks (progress bar clamped to 100 max)
  const todayPercent = Math.min(
    100,
    Math.round((todayDoneMinutes / dailyTarget) * 100)
  );
  const weekPercent = Math.min(
    100,
    Math.round((weekDoneMinutes / weeklyTarget) * 100)
  );
  const monthPercent = Math.min(
    100,
    Math.round((monthDoneMinutes / targets.monthlyFocusMinutes) * 100)
  );

  const todayFocus = {
    doneFormatted: formatMinutesToHoursMinutes(todayDoneMinutes),
    targetFormatted,
    summaryText: `${formatMinutesToHoursMinutes(todayDoneMinutes)} of ${targetFormatted} focus target`,
    percent: todayPercent,
  };

  const weekFocus = {
    label: 'This week',
    ratioFormatted: `${formatMinutesToHoursMinutes(weekDoneMinutes)} / ${formatMinutesToHoursMinutes(weeklyTarget)}`,
    percent: weekPercent,
  };

  const monthFocus = {
    label: 'This month',
    ratioFormatted: `${formatMinutesToHoursMinutes(monthDoneMinutes)} / ${formatMinutesToHoursMinutes(targets.monthlyFocusMinutes)}`,
    percent: monthPercent,
  };

  // 5. Plan Rows
  const planRows: DerivedPlanRow[] = tasks.map((task) => {
    const leftMinutes = Math.max(0, task.plannedMinutes - task.doneMinutes);
    const leftFormatted = formatMinutesToHoursMinutes(leftMinutes);
    const timeOnly = formatIsoTime(task.startIso);
    const durationFormatted = formatMinutesToHoursMinutes(task.plannedMinutes);

    let timeDisplay = '';
    let statusDot: 'current' | 'risk' | 'scheduled' = 'scheduled';

    if (task.status === 'in_progress') {
      timeDisplay = `now, ${leftFormatted} left`;
      statusDot = 'current';
    } else if (task.pushesPastTarget) {
      timeDisplay = `${timeOnly} · ${durationFormatted}`;
      statusDot = 'risk';
    } else {
      const isToday = task.startIso.startsWith('2024-10-24');
      if (isToday) {
        timeDisplay = `${timeOnly} · ${durationFormatted}`;
      } else {
        const weekday = new Intl.DateTimeFormat('en-US', {
          weekday: 'short',
          timeZone: 'America/Los_Angeles',
        }).format(new Date(task.startIso));
        timeDisplay = `${weekday} ${timeOnly} · ${durationFormatted}`;
      }
      statusDot = 'scheduled';
    }

    return {
      id: task.id,
      title: task.title,
      timeDisplay,
      statusDot,
      pushesPastTarget: Boolean(task.pushesPastTarget),
      tooltipText: task.pushesPastTarget ? `Pushes today ${overageFormatted} past 6h target` : undefined,
      dateDisplay: `${formatIsoDate(task.startIso)} ${timeOnly}`,
    };
  });

  // 6. Suggested Action (description derived dynamically from data)
  // In manual mode, suggestion cards are hidden per Phase 9 spec.
  // Auto-schedule stores setting and behaves like suggest_only until engine exists.
  // PLACEHOLDER: Auto-schedule behaves like Suggest only until the workload engine is connected
  let suggestedAction = null;
  const isManualMode = settings?.autonomyMode === 'manual';
  if (!isManualMode && !suggestionDismissed && !suggestionAccepted && fixture.suggestedAction) {
    const targetTaskId = fixture.suggestedAction.targetTaskId;
    const remainingTodayWithoutTarget = remainingTodayTasks
      .filter((t) => t.id !== targetTaskId)
      .reduce((sum, t) => sum + Math.max(0, t.plannedMinutes - t.doneMinutes), 0);
    const projectedWithoutTarget = todayDoneMinutes + remainingTodayWithoutTarget;

    const targetTask = tasks.find((t) => t.id === targetTaskId);
    const targetTaskDuration = targetTask ? targetTask.plannedMinutes : 0;
    const tomorrowTasks = tasks.filter(
      (t) => t.startIso.startsWith('2024-10-25') && t.id !== targetTaskId
    );
    const tomorrowExistingMinutes = tomorrowTasks.reduce(
      (sum, t) => sum + Math.max(0, t.plannedMinutes - t.doneMinutes),
      0
    );
    const tomorrowProjected = tomorrowExistingMinutes + targetTaskDuration;

    const otherBlocks = tasks
      .filter((t) => t.id !== targetTaskId)
      .map((t) => ({ startIso: t.startIso, endIso: t.endIso }));
    const slot = findFirstSlot(
      targetTaskDuration,
      '2024-10-24T14:30:00-07:00',
      undefined,
      undefined,
      otherBlocks
    );
    const title =
      slot && targetTask
        ? `Move ${targetTask.title} to ${slot.dateFormatted}, ${slot.startFormatted}.`
        : fixture.suggestedAction.title;

    suggestedAction = {
      id: fixture.suggestedAction.id,
      title,
      description: deriveSuggestionCopy(
        projectedWithoutTarget,
        tomorrowProjected,
        dailyTarget
      ),
    };
  }

  return {
    user: {
      greeting: user.greeting,
      name: user.name,
      greetingFull: `${user.greeting}, ${user.name}`,
    },
    tasksLeftText: `${remainingTodayTasks.length} tasks left today.`,
    isAtRisk,
    bannerText,
    currentTask: derivedCurrentTask,
    todayFocus,
    weekFocus,
    monthFocus,
    planRows,
    suggestedAction,
  };
}

/**
 * Thin data hook reading fixtures through the shared in-memory store, computing selectors,
 * and handling local state interactions.
 */
export function useHomeData(): UseHomeDataReturn {
  const [storeState, actions] = usePlanStore();

  // Dev simulation query param: ?state=loading|empty|error
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const stateOverride = import.meta.env.DEV ? searchParams?.get('state') : null;

  const status: HomeDataStatus = useMemo(() => {
    if (stateOverride === 'loading') return 'loading';
    if (stateOverride === 'error') return 'error';
    if (stateOverride === 'empty') return 'empty';
    return 'success';
  }, [stateOverride]);

  const data = useMemo(() => {
    if (status !== 'success') return null;
    return selectHomeData(
      storeState.fixture,
      storeState.tasks,
      storeState.suggestionDismissed,
      storeState.suggestionAccepted,
      storeState.settings
    );
  }, [status, storeState]);

  return {
    status,
    data,
    error: status === 'error' ? 'Failed to synchronize schedule from calibration engine.' : undefined,
    onAcceptMove: actions.acceptMove,
    onDismissSuggestion: actions.dismissSuggestion,
    onMarkComplete: actions.markComplete,
    onReset: actions.resetStore,
  };
}
