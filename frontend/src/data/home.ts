import { useState, useMemo } from 'react';
import { homeFixture, HomeFixture, HomeTaskPrimitive } from '../mocks/home';
import {
  formatMinutesToHoursMinutes,
  formatIsoTime,
  formatIsoDate,
} from '../lib/metis/formatters';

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
  suggestionAccepted: boolean
): DerivedHomeData {
  const { user, targets, focusDoneSoFar } = fixture;

  // 1. Identify tasks scheduled for today (Oct 24)
  const isTodayTask = (task: HomeTaskPrimitive) => task.startIso.startsWith('2024-10-24');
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

  const projectedTotalToday = focusDoneSoFar.todayMinutes + remainingMinutesToday;
  // If user accepted suggestion, today's schedule fits target (overage = 0)
  const overageMinutes = suggestionAccepted
    ? 0
    : Math.max(0, projectedTotalToday - targets.dailyFocusMinutes);

  const isAtRisk = overageMinutes > 0;
  const targetFormatted = formatMinutesToHoursMinutes(targets.dailyFocusMinutes);
  const overageFormatted = formatMinutesToHoursMinutes(overageMinutes);

  const bannerText = isAtRisk
    ? `Today's plan runs ${overageFormatted} past your ${targetFormatted} focus target.`
    : `Today fits your plan.`;

  // 4. Today / Week / Month focus blocks
  const todayPercent = Math.min(
    100,
    Math.round((focusDoneSoFar.todayMinutes / targets.dailyFocusMinutes) * 100)
  );
  const weekPercent = Math.min(
    100,
    Math.round((focusDoneSoFar.weekMinutes / targets.weeklyFocusMinutes) * 100)
  );
  const monthPercent = Math.min(
    100,
    Math.round((focusDoneSoFar.monthMinutes / targets.monthlyFocusMinutes) * 100)
  );

  const todayFocus = {
    doneFormatted: formatMinutesToHoursMinutes(focusDoneSoFar.todayMinutes),
    targetFormatted,
    summaryText: `${formatMinutesToHoursMinutes(focusDoneSoFar.todayMinutes)} of ${targetFormatted} focus target`,
    percent: todayPercent,
  };

  const weekFocus = {
    label: 'This week',
    ratioFormatted: `${formatMinutesToHoursMinutes(focusDoneSoFar.weekMinutes)} / ${formatMinutesToHoursMinutes(targets.weeklyFocusMinutes)}`,
    percent: weekPercent,
  };

  const monthFocus = {
    label: 'This month',
    ratioFormatted: `${formatMinutesToHoursMinutes(focusDoneSoFar.monthMinutes)} / ${formatMinutesToHoursMinutes(targets.monthlyFocusMinutes)}`,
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

  // 6. Suggested Action
  let suggestedAction = null;
  if (!suggestionDismissed && !suggestionAccepted && fixture.suggestedAction) {
    suggestedAction = {
      id: fixture.suggestedAction.id,
      title: fixture.suggestedAction.title,
      description: fixture.suggestedAction.description,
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
 * Thin data hook reading fixtures, computing selectors, and handling local state interactions.
 */
export function useHomeData(): UseHomeDataReturn {
  const [tasks, setTasks] = useState<HomeTaskPrimitive[]>(homeFixture.tasks);
  const [suggestionDismissed, setSuggestionDismissed] = useState(false);
  const [suggestionAccepted, setSuggestionAccepted] = useState(false);

  // Dev simulation query param: ?state=loading|empty|error
  const searchParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const stateOverride = import.meta.env.DEV ? searchParams?.get('state') : null;

  const status: HomeDataStatus = useMemo(() => {
    if (stateOverride === 'loading') return 'loading';
    if (stateOverride === 'error') return 'error';
    if (stateOverride === 'empty') return 'empty';
    return 'success';
  }, [stateOverride]);

  const onAcceptMove = () => {
    setSuggestionAccepted(true);
    // Move Model Review (task-483) to tomorrow 9:30 AM (2024-10-25T09:30:00-07:00)
    setTasks((prev) =>
      prev.map((t) => {
        if (t.id === 'task-483') {
          return {
            ...t,
            startIso: '2024-10-25T09:30:00-07:00',
            endIso: '2024-10-25T11:15:00-07:00',
            pushesPastTarget: false,
          };
        }
        return t;
      })
    );
  };

  const onDismissSuggestion = () => {
    setSuggestionDismissed(true);
  };

  const onMarkComplete = (taskId: string) => {
    setTasks((prev) => {
      const updated = prev.map((t) => {
        if (t.id === taskId) {
          return { ...t, status: 'completed' as const, doneMinutes: t.plannedMinutes };
        }
        return t;
      });

      // Promote the next scheduled task to in_progress
      const nextTask = updated.find((t) => t.status === 'scheduled');
      if (nextTask) {
        return updated.map((t) => (t.id === nextTask.id ? { ...t, status: 'in_progress' as const } : t));
      }
      return updated;
    });
  };

  const onReset = () => {
    setTasks(homeFixture.tasks);
    setSuggestionDismissed(false);
    setSuggestionAccepted(false);
  };

  const data = useMemo(() => {
    if (status !== 'success') return null;
    return selectHomeData(homeFixture, tasks, suggestionDismissed, suggestionAccepted);
  }, [status, tasks, suggestionDismissed, suggestionAccepted]);

  return {
    status,
    data,
    error: status === 'error' ? 'Failed to synchronize schedule from calibration engine.' : undefined,
    onAcceptMove,
    onDismissSuggestion,
    onMarkComplete,
    onReset,
  };
}
