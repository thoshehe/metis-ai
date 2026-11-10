import { useMemo } from 'react';
import { statsFixture, StatsFixture } from '../mocks/stats';
import { usePlanStore } from './store';
import { formatMinutesToHoursMinutes } from '../lib/metis/formatters';
import { METRIC_DEFINITIONS } from '../content/metrics';

export type StatsDataStatus = 'loading' | 'empty' | 'error' | 'success';

export interface DayBarLayout {
  solidPercent: number;
  overagePercent: number;
  scheduledPercent: number;
  targetLinePercent: number;
}

/**
 * Pure layout helper converting day minutes into horizontal bar percentage segments.
 * Baseline scale defaults to 480 minutes (8 hours).
 */
export function layoutDayBar(
  actualMinutes: number,
  scheduledMinutes: number,
  targetMinutes: number,
  maxScaleMinutes: number = 480
): DayBarLayout {
  const scale = Math.max(1, maxScaleMinutes);

  const solidMinutes = Math.min(actualMinutes, targetMinutes);
  const overageMinutes = Math.max(0, actualMinutes - targetMinutes);

  const solidPercent = Number(((solidMinutes / scale) * 100).toFixed(2));
  const overagePercent = Number(((overageMinutes / scale) * 100).toFixed(2));
  const scheduledPercent = Number(((scheduledMinutes / scale) * 100).toFixed(2));
  const targetLinePercent = Number(((targetMinutes / scale) * 100).toFixed(2));

  return {
    solidPercent,
    overagePercent,
    scheduledPercent,
    targetLinePercent,
  };
}

export interface DerivedDayRow {
  dayKey: string;
  label: string;
  dateStr: string;
  isToday: boolean;
  actualMinutes: number;
  scheduledMinutes: number;
  primaryMetricText: string;
  secondaryMetricText: string;
  barLayout: DayBarLayout;
  ariaDescription: string;
}

export interface DerivedStatCard {
  id: string;
  title: string;
  valueDisplay: string;
  metaDisplay: string;
  definition: string;
}

export interface DerivedTimePeriodRow {
  period: 'morning' | 'afternoon' | 'evening';
  label: string;
  completed: number;
  planned: number;
  ratioDisplay: string;
  percent: number;
  isLowData: boolean;
}

export interface DerivedStatsData {
  header: {
    title: string;
    subtitle: string;
  };
  invertedCard: {
    headline: string;
    evidenceText: string;
    linkText: string;
    linkHref: string;
  };
  statCards: DerivedStatCard[];
  thisWeek: {
    title: string;
    totalLoggedDisplay: string;
    caption: string;
    days: DerivedDayRow[];
    targetLinePercent: number;
  };
  whenYouFinish: {
    title: string;
    rows: DerivedTimePeriodRow[];
    footnote: string;
  };
}

export interface UseStatsDataReturn {
  status: StatsDataStatus;
  data: DerivedStatsData | null;
  error?: string;
}

/**
 * Pure selector generating all derived Stats screen models.
 */
export function selectStatsData(
  fixture: StatsFixture,
  thuActualMinutes: number,
  thuScheduledMinutes: number,
  friScheduledMinutes: number,
  isCalibrationEnabled: boolean = true,
  dailyTargetMinutes?: number
): DerivedStatsData {
  // 1. Inverted Card: 8% derived from calibration factor 1.08, or disabled message
  const overagePct = Math.round((fixture.calibration.factor - 1) * 100);
  const invertedCard = {
    headline: isCalibrationEnabled
      ? `Your tasks run about ${overagePct}% longer than you estimate.`
      : 'Metis is not adjusting your estimates.',
    evidenceText: `${fixture.calibration.evidenceLabel} · ${fixture.calibration.totalTasks} tasks`,
    linkText: 'See what Metis learned →',
    linkHref: '/learned',
  };

  // 2. Three Equal Stat Cards with Definitions
  const monthPercent = Math.round(
    (fixture.monthly.focusMinutes / fixture.monthly.targetMinutes) * 100
  );
  const completionPercent = Math.round(
    (fixture.completion.completedBlocks / fixture.completion.totalBlocks) * 100
  );
  const onTimePercent = Math.round(
    (fixture.onTimeStarts.onTimeCount / fixture.onTimeStarts.evaluatedCount) * 100
  );

  const statCards: DerivedStatCard[] = [
    {
      id: 'focus-time',
      title: 'Focus time',
      valueDisplay: `${formatMinutesToHoursMinutes(fixture.monthly.focusMinutes)}`,
      metaDisplay: `of ${formatMinutesToHoursMinutes(fixture.monthly.targetMinutes)} month target (${monthPercent}%)`,
      definition: METRIC_DEFINITIONS.focusTime,
    },
    {
      id: 'completion',
      title: 'Completion',
      valueDisplay: `${fixture.completion.completedBlocks} of ${fixture.completion.totalBlocks}`,
      metaDisplay: `planned blocks = ${completionPercent}%`,
      definition: METRIC_DEFINITIONS.completion,
    },
    {
      id: 'on-time-starts',
      title: 'On-time starts',
      valueDisplay: `${fixture.onTimeStarts.onTimeCount} of ${fixture.onTimeStarts.evaluatedCount}`,
      metaDisplay: `= ${onTimePercent}%`,
      definition: METRIC_DEFINITIONS.onTimeStarts,
    },
  ];

  // 3. Card "This week" (Oct 21–27) - 7 day rows
  const target = dailyTargetMinutes ?? fixture.dailyTargetMinutes;
  const maxScale = 480; // 8 hours max horizontal scale

  const mon = fixture.pastDays.find((d) => d.dayKey === 'mon')!.actualMinutes;
  const tue = fixture.pastDays.find((d) => d.dayKey === 'tue')!.actualMinutes;
  const wed = fixture.pastDays.find((d) => d.dayKey === 'wed')!.actualMinutes;
  const sat = 0;
  const sun = 0;

  const totalLoggedMinutes = mon + tue + wed + thuActualMinutes;
  const totalLoggedDisplay = formatMinutesToHoursMinutes(totalLoggedMinutes);

  // Past days count over 6h target: Mon (390 > 360), Tue (360 <= 360), Wed (450 > 360) => 2 of 3
  const pastDays = fixture.pastDays;
  const pastDaysOverTarget = pastDays.filter((d) => d.actualMinutes > target).length;
  const caption = `You went over your ${formatMinutesToHoursMinutes(target)} target on ${pastDaysOverTarget} of ${pastDays.length} past days.`;

  const days: DerivedDayRow[] = [
    {
      dayKey: 'mon',
      label: 'Mon',
      dateStr: 'Oct 21',
      isToday: false,
      actualMinutes: mon,
      scheduledMinutes: 0,
      primaryMetricText: formatMinutesToHoursMinutes(mon),
      secondaryMetricText: `Target met (+${formatMinutesToHoursMinutes(mon - target)})`,
      barLayout: layoutDayBar(mon, 0, target, maxScale),
      ariaDescription: `Monday: ${formatMinutesToHoursMinutes(mon)} logged, target met with ${formatMinutesToHoursMinutes(mon - target)} overage`,
    },
    {
      dayKey: 'tue',
      label: 'Tue',
      dateStr: 'Oct 22',
      isToday: false,
      actualMinutes: tue,
      scheduledMinutes: 0,
      primaryMetricText: formatMinutesToHoursMinutes(tue),
      secondaryMetricText: '100% capacity',
      barLayout: layoutDayBar(tue, 0, target, maxScale),
      ariaDescription: `Tuesday: ${formatMinutesToHoursMinutes(tue)} logged, 100% capacity exactly on target`,
    },
    {
      dayKey: 'wed',
      label: 'Wed',
      dateStr: 'Oct 23',
      isToday: false,
      actualMinutes: wed,
      scheduledMinutes: 0,
      primaryMetricText: formatMinutesToHoursMinutes(wed),
      secondaryMetricText: `+${formatMinutesToHoursMinutes(wed - target)} overage`,
      barLayout: layoutDayBar(wed, 0, target, maxScale),
      ariaDescription: `Wednesday: ${formatMinutesToHoursMinutes(wed)} logged, ${formatMinutesToHoursMinutes(wed - target)} over target`,
    },
    {
      dayKey: 'thu',
      label: 'Thu',
      dateStr: 'Oct 24',
      isToday: true,
      actualMinutes: thuActualMinutes,
      scheduledMinutes: thuScheduledMinutes,
      primaryMetricText: `${formatMinutesToHoursMinutes(thuActualMinutes)} logged`,
      secondaryMetricText: `${formatMinutesToHoursMinutes(thuScheduledMinutes)} planned`,
      barLayout: layoutDayBar(thuActualMinutes, thuScheduledMinutes, target, maxScale),
      ariaDescription: `Thursday (Today): ${formatMinutesToHoursMinutes(thuActualMinutes)} logged, ${formatMinutesToHoursMinutes(thuScheduledMinutes)} remaining scheduled`,
    },
    {
      dayKey: 'fri',
      label: 'Fri',
      dateStr: 'Oct 25',
      isToday: false,
      actualMinutes: 0,
      scheduledMinutes: friScheduledMinutes,
      primaryMetricText: `${formatMinutesToHoursMinutes(friScheduledMinutes)} planned`,
      secondaryMetricText:
        friScheduledMinutes > target
          ? `+${formatMinutesToHoursMinutes(friScheduledMinutes - target)} overage`
          : 'Under-allocated',
      barLayout: layoutDayBar(0, friScheduledMinutes, target, maxScale),
      ariaDescription: `Friday: ${formatMinutesToHoursMinutes(friScheduledMinutes)} scheduled`,
    },
    {
      dayKey: 'sat',
      label: 'Sat',
      dateStr: 'Oct 26',
      isToday: false,
      actualMinutes: sat,
      scheduledMinutes: 0,
      primaryMetricText: '0h 00m',
      secondaryMetricText: 'Rest day',
      barLayout: layoutDayBar(0, 0, target, maxScale),
      ariaDescription: 'Saturday: Rest day',
    },
    {
      dayKey: 'sun',
      label: 'Sun',
      dateStr: 'Oct 27',
      isToday: false,
      actualMinutes: sun,
      scheduledMinutes: 0,
      primaryMetricText: '0h 00m',
      secondaryMetricText: 'Rest day',
      barLayout: layoutDayBar(0, 0, target, maxScale),
      ariaDescription: 'Sunday: Rest day',
    },
  ];

  // 4. Card "When you finish work"
  const whenYouFinishRows: DerivedTimePeriodRow[] = fixture.timeOfDayCompletion.map((row) => {
    const pct = row.planned > 0 ? Math.round((row.completed / row.planned) * 100) : 0;
    const isLowData = row.planned < fixture.settings.minBlocksForEvidence;
    return {
      period: row.period,
      label: row.label,
      completed: row.completed,
      planned: row.planned,
      ratioDisplay: `${row.completed} of ${row.planned}`,
      percent: pct,
      isLowData,
    };
  });

  return {
    header: {
      title: 'Stats',
      subtitle: 'October so far',
    },
    invertedCard,
    statCards,
    thisWeek: {
      title: 'This week (Oct 21–27)',
      totalLoggedDisplay,
      caption,
      days,
      targetLinePercent: (target / maxScale) * 100, // 75%
    },
    whenYouFinish: {
      title: 'When you finish work',
      rows: whenYouFinishRows,
      footnote: 'High-priority work is scheduled in the morning, so this may reflect scheduling, not energy.',
    },
  };
}

/**
 * Data hook for StatsPage, backing Thursday and Friday dynamically through usePlanStore.
 */
export function useStatsData(): UseStatsDataReturn {
  const [storeState] = usePlanStore();

  // Dev simulation query param: ?state=loading|empty|error
  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const stateOverride = import.meta.env.DEV ? searchParams?.get('state') : null;

  const status: StatsDataStatus = useMemo(() => {
    if (stateOverride === 'loading') return 'loading';
    if (stateOverride === 'empty') return 'empty';
    if (stateOverride === 'error') return 'error';
    return 'success';
  }, [stateOverride]);

  const data = useMemo(() => {
    if (status !== 'success') return null;

    // Thursday actual = store today's done (includes completed sprint if marked complete)
    const initialDone = storeState.fixture.tasks.reduce((sum, t) => sum + t.doneMinutes, 0);
    const currentDone = storeState.tasks.reduce((sum, t) => sum + t.doneMinutes, 0);
    const extraDone = Math.max(0, currentDone - initialDone);
    const thuActualMinutes = storeState.fixture.focusDoneSoFar.todayMinutes + extraDone;

    // Thursday scheduled = remaining today tasks in store
    const todayRemainingTasks = storeState.tasks.filter((t) => {
      if (storeState.suggestionAccepted && t.id === 'task-483') return false;
      return t.startIso.startsWith('2024-10-24') && t.status !== 'completed';
    });
    const thuScheduledMinutes = todayRemainingTasks.reduce(
      (sum, t) => sum + Math.max(0, t.plannedMinutes - t.doneMinutes),
      0
    );

    // Friday scheduled = sum of remaining scheduled tasks for Friday in store (Stakeholder Update 45m plus Model Review 105m if moved)
    const friTasks = storeState.tasks.filter(
      (t) => t.startIso.startsWith('2024-10-25') && t.status !== 'completed'
    );
    const friScheduledMinutes = friTasks.reduce(
      (sum, t) => sum + Math.max(0, t.plannedMinutes - t.doneMinutes),
      0
    );

    return selectStatsData(
      statsFixture,
      thuActualMinutes,
      thuScheduledMinutes,
      friScheduledMinutes,
      storeState.learnedSignals.calibration,
      storeState.settings?.dailyFocusMinutes
    );
  }, [status, storeState]);

  return {
    status,
    data,
    error: status === 'error' ? 'Failed to synchronize analytics metrics from calibration engine.' : undefined,
  };
}

