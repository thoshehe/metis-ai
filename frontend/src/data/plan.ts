import { useMemo } from 'react';
import { planFixture } from '../mocks/plan';
import { usePlanStore } from './store';
import {
  formatMinutesToHoursMinutes,
  formatIsoTime,
  deriveSuggestionCopy,
} from '../lib/metis/formatters';
import { findFirstSlot } from '../lib/metis/findFirstSlot';

export type PlanDataStatus = 'loading' | 'empty' | 'error' | 'success';

export interface LayoutBlockInput {
  id: string;
  title: string;
  type: 'completed' | 'calendar_event' | 'buffer' | 'task';
  startIso: string;
  endIso: string;
  tag?: string;
  ticketId?: string;
  ticketLabel?: string;
  project?: string;
  pushesPastTarget?: boolean;
  tooltipText?: string;
}

export interface PositionedBlock extends LayoutBlockInput {
  topPercent: number;
  heightPercent: number;
  startFormatted: string;
  endFormatted: string;
  durationMinutes: number;
  durationFormatted: string;
}

export interface TimelineHourMarker {
  timeLabel: string;
  topPercent: number;
}

/**
 * Pure layout helper: converts time ranges into percentage vertical offsets and heights.
 * Tested via unit tests.
 */
export function layoutBlocks(
  blocks: LayoutBlockInput[],
  dayStartIso: string,
  dayEndIso: string
): PositionedBlock[] {
  const dayStart = new Date(dayStartIso).getTime();
  const dayEnd = new Date(dayEndIso).getTime();
  const totalDayMs = Math.max(1, dayEnd - dayStart);

  return blocks.map((block) => {
    const blockStart = new Date(block.startIso).getTime();
    const blockEnd = new Date(block.endIso).getTime();

    const startOffsetMs = Math.max(0, blockStart - dayStart);
    const durationMs = Math.max(0, blockEnd - blockStart);

    const topPercent = Number(((startOffsetMs / totalDayMs) * 100).toFixed(2));
    const heightPercent = Number(((durationMs / totalDayMs) * 100).toFixed(2));

    const durationMinutes = Math.round(durationMs / (1000 * 60));

    return {
      ...block,
      topPercent,
      heightPercent,
      startFormatted: formatIsoTime(block.startIso),
      endFormatted: formatIsoTime(block.endIso),
      durationMinutes,
      durationFormatted: formatMinutesToHoursMinutes(durationMinutes),
    };
  });
}

/**
 * Calculates vertical percentage position for the mock "now" line.
 */
export function calculateNowPercent(
  nowIso: string,
  dayStartIso: string,
  dayEndIso: string
): number {
  const dayStart = new Date(dayStartIso).getTime();
  const dayEnd = new Date(dayEndIso).getTime();
  const nowMs = new Date(nowIso).getTime();
  const totalDayMs = Math.max(1, dayEnd - dayStart);

  const clampedNow = Math.min(Math.max(nowMs, dayStart), dayEnd);
  return Number((((clampedNow - dayStart) / totalDayMs) * 100).toFixed(2));
}

export interface DerivedPlanTaskRow {
  id: string;
  title: string;
  ticketDisplay?: string;
  timeDisplay: string;
  durationDisplay: string;
  statusDot: 'current' | 'risk' | 'scheduled' | 'completed';
  pushesPastTarget?: boolean;
}

export interface DerivedPlanData {
  header: {
    title: string;
    subtitle: string;
  };
  banner: {
    isAtRisk: boolean;
    text: string;
  };
  timeline: {
    hourMarkers: TimelineHourMarker[];
    positionedBlocks: PositionedBlock[];
    nowLinePercent: number;
    nowTimeFormatted: string;
  };
  capacityCard: {
    heroNumeral: string;
    heroSubtitle: string;
    targetFormatted: string;
    overageFormatted: string;
    overageCaption: string;
    isOverTarget: boolean;
    overageMinutes: number;
    targetPercent: number;
    overagePercent: number;
    remainingFocusToday: string;
    plannedWorkRemaining: string;
    weekRatioFormatted: string;
    monthRatioFormatted: string;
  };
  proposal: {
    id: string;
    title: string;
    description: string;
    visible: boolean;
  } | null;
  scheduledTasks: DerivedPlanTaskRow[];
}

export interface UsePlanDataReturn {
  status: PlanDataStatus;
  data: DerivedPlanData | null;
  error?: string;
  onAcceptMove: () => void;
  onDismissProposal: () => void;
}

export function usePlanData(): UsePlanDataReturn {
  const [storeState, actions] = usePlanStore();

  // Dev simulation query param: ?state=loading|empty|error
  const searchParams =
    typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const stateOverride = import.meta.env.DEV ? searchParams?.get('state') : null;

  const status: PlanDataStatus = useMemo(() => {
    if (stateOverride === 'loading') return 'loading';
    if (stateOverride === 'error') return 'error';
    if (stateOverride === 'empty') return 'empty';
    return 'success';
  }, [stateOverride]);

  const data = useMemo<DerivedPlanData | null>(() => {
    if (status !== 'success') return null;

    const { fixture, tasks, suggestionAccepted, suggestionDismissed, completedTasksExtraMinutes } =
      storeState;

    // 1. Identify tasks scheduled for today (2024-10-24)
    const isTodayTask = (t: typeof tasks[0]) => {
      if (suggestionAccepted && t.id === 'task-483') return false;
      return t.startIso.startsWith('2024-10-24');
    };
    const todayTasks = tasks.filter(isTodayTask);
    const remainingTodayTasks = todayTasks.filter((t) => t.status !== 'completed');

    // 2. Compute focus calculations
    const todayDoneMinutes = fixture.focusDoneSoFar.todayMinutes + completedTasksExtraMinutes;
    const remainingMinutesToday = remainingTodayTasks.reduce((sum, t) => {
      return sum + Math.max(0, t.plannedMinutes - t.doneMinutes);
    }, 0);

    const projectedTotalToday = todayDoneMinutes + remainingMinutesToday;
    const dailyTarget = storeState.settings?.dailyFocusMinutes ?? fixture.targets.dailyFocusMinutes;
    const tolerance = fixture.targets.fitToleranceMinutes;
    const rawOverage = Math.max(0, projectedTotalToday - dailyTarget);
    const overageMinutes = suggestionAccepted ? 0 : rawOverage;

    const isWithinTolerance = overageMinutes <= tolerance;
    const isAtRisk = !isWithinTolerance;

    const targetFormatted = formatMinutesToHoursMinutes(dailyTarget);
    const overageFormatted = formatMinutesToHoursMinutes(overageMinutes);

    const bannerText = isWithinTolerance
      ? `Today fits your plan: ${formatMinutesToHoursMinutes(projectedTotalToday)} of ${targetFormatted} target.`
      : `Today's plan runs ${overageFormatted} past your ${targetFormatted} focus target.`;

    // 3. Assemble timeline blocks
    const dynamicTaskBlocks: LayoutBlockInput[] = todayTasks.map((t) => {
      const ticketLabel = t.ticketId
        ? `#${t.ticketId} ${t.id === 'task-482' ? 'Sprint' : t.title}`
        : t.title;
      return {
        id: t.id,
        title: t.title,
        ticketLabel,
        type: 'task',
        startIso: t.startIso,
        endIso: t.endIso,
        ticketId: t.ticketId,
        project: t.project,
        pushesPastTarget: Boolean(t.pushesPastTarget && !suggestionAccepted),
        tooltipText: t.pushesPastTarget ? `Pushes today ${overageFormatted} past 6h target` : undefined,
      };
    });

    const allBlocks: LayoutBlockInput[] = [
      ...planFixture.fixedBlocks.map((b) => ({
        ...b,
        tooltipText: b.type === 'buffer' ? '4m transition buffer before next task' : undefined,
      })),
      ...dynamicTaskBlocks,
    ];

    const positionedBlocks = layoutBlocks(
      allBlocks,
      planFixture.dayStartIso,
      planFixture.dayEndIso
    );

    // 4. Generate hour markers from 9 AM to 6 PM (9 hours = 10 markers)
    const hours = [
      { label: '9:00 AM', ms: 0 },
      { label: '10:00 AM', ms: 60 },
      { label: '11:00 AM', ms: 120 },
      { label: '12:00 PM', ms: 180 },
      { label: '1:00 PM', ms: 240 },
      { label: '2:00 PM', ms: 300 },
      { label: '3:00 PM', ms: 360 },
      { label: '4:00 PM', ms: 420 },
      { label: '5:00 PM', ms: 480 },
      { label: '6:00 PM', ms: 540 },
    ];
    const hourMarkers: TimelineHourMarker[] = hours.map((h) => ({
      timeLabel: h.label,
      topPercent: Number(((h.ms / 540) * 100).toFixed(2)),
    }));

    const nowLinePercent = calculateNowPercent(
      planFixture.mockCurrentTimeIso,
      planFixture.dayStartIso,
      planFixture.dayEndIso
    );
    const nowTimeFormatted = formatIsoTime(planFixture.mockCurrentTimeIso);

    // 5. Capacity side card metrics
    // Hero numeral: "7h 23m" (derived from projectedTotalToday)
    const heroNumeral = formatMinutesToHoursMinutes(projectedTotalToday);
    const heroSubtitle = `${heroNumeral} planned · ${targetFormatted} focus target`;
    const remainingFocusToday = formatMinutesToHoursMinutes(
      Math.max(0, dailyTarget - todayDoneMinutes)
    );
    const plannedWorkRemaining = formatMinutesToHoursMinutes(remainingMinutesToday);

    // Progress bar segment percentages
    const totalScale = Math.max(dailyTarget, projectedTotalToday);
    const targetPercent = Math.min(100, Math.round((dailyTarget / totalScale) * 100));
    const overagePercent = Math.max(0, 100 - targetPercent);
    const overageCaption = isAtRisk ? `${overageFormatted} over` : 'On target';

    // 6. Proposal block (Rebalance Today)
    // In manual mode, proposal cards are hidden per Phase 9 spec.
    // Auto-schedule stores setting and behaves like suggest_only until engine exists.
    // PLACEHOLDER: Auto-schedule behaves like Suggest only until the workload engine is connected
    const isManualMode = storeState.settings?.autonomyMode === 'manual';
    const proposalVisible =
      !isManualMode &&
      !suggestionAccepted &&
      !suggestionDismissed &&
      Boolean(fixture.suggestedAction);

    let proposal = null;
    if (proposalVisible && fixture.suggestedAction) {
      const targetTaskId = fixture.suggestedAction.targetTaskId;
      const targetTask = tasks.find((t) => t.id === targetTaskId);
      const targetTaskDuration = targetTask ? targetTask.plannedMinutes : 0;

      const remainingTodayWithoutTarget = tasks
        .filter((t) => t.startIso.startsWith('2024-10-24') && t.status !== 'completed' && t.id !== targetTaskId)
        .reduce((sum, t) => sum + Math.max(0, t.plannedMinutes - t.doneMinutes), 0);
      const projectedWithoutTarget = todayDoneMinutes + remainingTodayWithoutTarget;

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
          : 'Move Model Review to Fri, Oct 25, 10:45 AM.';

      proposal = {
        id: fixture.suggestedAction.id,
        title,
        description: deriveSuggestionCopy(
          projectedWithoutTarget,
          tomorrowProjected,
          dailyTarget
        ),
        visible: true,
      };
    }

    // 7. Scheduled tasks list rows
    const scheduledTasks: DerivedPlanTaskRow[] = tasks.map((t) => {
      const leftMinutes = Math.max(0, t.plannedMinutes - t.doneMinutes);
      const isToday = t.startIso.startsWith('2024-10-24');
      const timeOnly = formatIsoTime(t.startIso);
      const weekday = new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        timeZone: 'America/Los_Angeles',
      }).format(new Date(t.startIso));

      let timeDisplay = '';
      let statusDot: 'current' | 'risk' | 'scheduled' | 'completed' = 'scheduled';

      if (t.status === 'completed') {
        timeDisplay = `${timeOnly} · Completed`;
        statusDot = 'completed';
      } else if (t.status === 'in_progress') {
        timeDisplay = `1:30–3:56 PM · ${formatMinutesToHoursMinutes(leftMinutes)} left`;
        statusDot = 'current';
      } else if (t.pushesPastTarget && !suggestionAccepted) {
        timeDisplay = `${timeOnly}–${formatIsoTime(t.endIso)}`;
        statusDot = 'risk';
      } else {
        timeDisplay = isToday
          ? `${timeOnly}–${formatIsoTime(t.endIso)}`
          : `${weekday}, ${timeOnly}`;
        statusDot = 'scheduled';
      }

      return {
        id: t.id,
        title: t.title,
        ticketDisplay: `#${t.ticketId} · ${t.project}`,
        timeDisplay,
        durationDisplay: formatMinutesToHoursMinutes(t.plannedMinutes),
        statusDot,
        pushesPastTarget: Boolean(t.pushesPastTarget && !suggestionAccepted),
      };
    });

    return {
      header: {
        title: 'Plan',
        subtitle: `Thu, Oct 24 · Working hours ${planFixture.workingHoursText} · ${targetFormatted} daily focus target`,
      },
      banner: {
        isAtRisk,
        text: bannerText,
      },
      timeline: {
        hourMarkers,
        positionedBlocks,
        nowLinePercent,
        nowTimeFormatted,
      },
      capacityCard: {
        heroNumeral,
        heroSubtitle,
        targetFormatted,
        overageFormatted,
        overageCaption,
        isOverTarget: isAtRisk,
        overageMinutes,
        targetPercent,
        overagePercent,
        remainingFocusToday,
        plannedWorkRemaining,
        weekRatioFormatted: `${formatMinutesToHoursMinutes(fixture.focusDoneSoFar.weekMinutes)} / ${formatMinutesToHoursMinutes(fixture.targets.weeklyFocusMinutes)}`,
        monthRatioFormatted: `${formatMinutesToHoursMinutes(fixture.focusDoneSoFar.monthMinutes)} / ${formatMinutesToHoursMinutes(fixture.targets.monthlyFocusMinutes)}`,
      },
      proposal,
      scheduledTasks,
    };
  }, [status, storeState]);

  return {
    status,
    data,
    error: status === 'error' ? 'Failed to synchronize schedule from calibration engine.' : undefined,
    onAcceptMove: actions.acceptMove,
    onDismissProposal: actions.dismissSuggestion,
  };
}
