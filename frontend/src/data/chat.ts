import { useState, useMemo, useCallback } from 'react';
import { HomeTaskPrimitive } from '../mocks/home';
import { usePlanStore } from './store';
import { formatMinutesToHoursMinutes } from '../lib/metis/formatters';
import { findFirstSlot } from '../lib/metis/findFirstSlot';
import { addCalendarDays } from '../lib/metis/calendarDays';

export interface WeekCapacityInput {
  tasks: HomeTaskPrimitive[];
  targets: {
    dailyFocusMinutes: number;
    weeklyFocusMinutes: number;
  };
  now?: string;
  focusDoneSoFar: {
    todayMinutes: number;
    weekMinutes: number;
  };
}

export interface WeekCapacityResult {
  freeMinutes: number;
  sumDailyFree: number;
  weeklyTargetRemaining: number;
  thursdayDailyFree: number;
  fridayDailyFree: number;
}

/**
 * Derives free capacity for the remainder of the work week (Thursday & Friday).
 * Enforces PRODUCT.md Capacity rules:
 * - Free working-hours time per day (480 min available minus scheduled remaining),
 *   capped by the daily focus target remaining.
 * - Overall window capacity is also capped by the weekly target remaining.
 *
 * PLACEHOLDER: replaced by the workload engine
 */
export function weekCapacity(input: WeekCapacityInput): WeekCapacityResult {
  const { tasks, targets, focusDoneSoFar } = input;

  // 1. Thursday (today: 2024-10-24)
  const scheduledRemainingToday = tasks
    .filter((t) => t.startIso.startsWith('2024-10-24') && t.status !== 'completed')
    .reduce((sum, t) => sum + Math.max(0, t.plannedMinutes - t.doneMinutes), 0);

  const thursdayWorkingLeft = Math.max(0, 480 - scheduledRemainingToday);
  const thursdayDailyFocusLeft = Math.max(
    0,
    targets.dailyFocusMinutes - focusDoneSoFar.todayMinutes - scheduledRemainingToday
  );
  const thursdayDailyFree = Math.min(thursdayWorkingLeft, thursdayDailyFocusLeft);

  // 2. Friday (tomorrow: 2024-10-25)
  const fridayScheduledRemaining = tasks
    .filter((t) => t.startIso.startsWith('2024-10-25') && t.status !== 'completed')
    .reduce((sum, t) => sum + Math.max(0, t.plannedMinutes - t.doneMinutes), 0);

  const fridayWorkingLeft = Math.max(0, 480 - fridayScheduledRemaining);
  const fridayDailyFocusLeft = Math.max(
    0,
    targets.dailyFocusMinutes - fridayScheduledRemaining
  );
  const fridayDailyFree = Math.min(fridayWorkingLeft, fridayDailyFocusLeft);

  const sumDailyFree = thursdayDailyFree + fridayDailyFree;

  // 3. Weekly Focus Target Cap
  // Remaining weekly focus target = weeklyTarget - weekDone - weekScheduledRemaining
  const weekScheduledRemaining = scheduledRemainingToday + fridayScheduledRemaining;
  const weeklyTargetRemaining = Math.max(
    0,
    targets.weeklyFocusMinutes - focusDoneSoFar.weekMinutes - weekScheduledRemaining
  );

  const freeMinutes = Math.min(sumDailyFree, weeklyTargetRemaining);

  return {
    freeMinutes,
    sumDailyFree,
    weeklyTargetRemaining,
    thursdayDailyFree,
    fridayDailyFree,
  };
}

export interface EvaluateTaskInput {
  taskMinutes: number;
  factor: number;
  capacity: number;
  margin?: number;
}

export interface EvaluateTaskResult {
  unadjustedMinutes: number;
  adjustedMinutes: number;
  capacityMinutes: number;
  shortMinutes: number;
  spareMinutes: number;
  reduceToMinutes: number;
  fits: boolean;
}

/**
 * Evaluates whether a proposed task duration fits within the given capacity this week.
 * Leaves at least `margin` minutes free when proposing a reduced size (PRODUCT.md rule).
 *
 * PLACEHOLDER: replaced by the workload engine
 */
export function evaluateTaskThisWeek(input: EvaluateTaskInput): EvaluateTaskResult {
  const { taskMinutes, factor, capacity, margin = 10 } = input;
  const adjustedMinutes = Math.round(taskMinutes * factor);
  const fits = adjustedMinutes <= capacity;
  const shortMinutes = Math.max(0, adjustedMinutes - capacity);
  const spareMinutes = Math.max(0, capacity - adjustedMinutes);
  const reduceToMinutes = Math.floor(Math.max(0, capacity - margin) / factor);

  return {
    unadjustedMinutes: taskMinutes,
    adjustedMinutes,
    capacityMinutes: capacity,
    shortMinutes,
    spareMinutes,
    reduceToMinutes,
    fits,
  };
}

/**
 * Parses a natural language task inquiry to extract the intended duration in minutes.
 * Examples:
 * - "Can I fit a new 3-hour task this week?" -> 180
 * - "Can I fit a 2-hour task this week?" -> 120
 * - "fit a 90m task" -> 90
 * - "fit a 1h 30m task" -> 90
 */
export function parseTaskQuestion(text: string): { durationMinutes: number } | null {
  const clean = text.toLowerCase().trim();

  // Pattern: "1h 30m" or "1 hour 30 mins"
  const comboMatch = clean.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h|-hour)\s*(?:and\s*)?(\d+)\s*(?:minutes?|mins?|m)/);
  if (comboMatch) {
    const hours = parseFloat(comboMatch[1]);
    const mins = parseInt(comboMatch[2], 10);
    return { durationMinutes: Math.round(hours * 60 + mins) };
  }

  // Pattern: "3-hour", "3 hours", "2.5h"
  const hoursMatch = clean.match(/(\d+(?:\.\d+)?)\s*(?:hours?|hrs?|h|-hour)/);
  if (hoursMatch) {
    const hours = parseFloat(hoursMatch[1]);
    return { durationMinutes: Math.round(hours * 60) };
  }

  // Pattern: "90 minutes", "45m", "100 min"
  const minsMatch = clean.match(/(\d+)\s*(?:minutes?|mins?|m)/);
  if (minsMatch) {
    const mins = parseInt(minsMatch[1], 10);
    return { durationMinutes: mins };
  }

  return null;
}

export interface CalculatedBoxRow {
  label: string;
  value: string;
}

export interface CalculatedBoxData {
  rows: CalculatedBoxRow[];
}

export interface ChatActionButton {
  id: string;
  label: string;
  variant: 'primary' | 'secondary';
  type: 'schedule_monday' | 'schedule_slot' | 'reduce';
  reduceToMinutes?: number;
  slotIso?: string;
}

export interface ChatMessageItem {
  id: string;
  sender: 'user' | 'assistant';
  text?: string;
  verdict?: string;
  verdictType?: 'fits' | 'shortfall';
  calculated?: CalculatedBoxData;
  slotSentence?: string;
  actions?: ChatActionButton[];
  confirmation?: string;
}

export type ChatDataStatus = 'loading' | 'empty' | 'error' | 'success';

export interface UseChatDataReturn {
  status: ChatDataStatus;
  messages: ChatMessageItem[];
  error?: string;
  isManualMode: boolean;
  onSendMessage: (text: string) => void;
  onScheduleAction: (messageId: string, button: ChatActionButton) => void;
  onReduceScope: (messageId: string, reduceToMinutes: number) => void;
  onReset: () => void;
}

const FALLBACK_MESSAGE =
  'I can check whether a task of a given length fits this week, for example: Can I fit a 2-hour task this week?';

/**
 * Formats a slot candidate sentence.
 */
function buildSlotSentence(
  fits: boolean,
  adjustedMinutes: number,
  nowIso: string,
  blocks: Array<{ startIso: string; endIso: string }>
): { sentence: string; slotCandidateIso?: string } {
  if (fits) {
    // Fits this week -> find first slot this week
    const slot = findFirstSlot(adjustedMinutes, nowIso, undefined, undefined, blocks, 2);
    if (slot) {
      return {
        sentence: `The earliest opening that fits it is ${slot.dateFormatted}, ${slot.startFormatted}-${slot.endFormatted}.`,
        slotCandidateIso: slot.startIso,
      };
    }
  }

  // Shortfall: next week starts Monday Oct 28
  const nextMonday = addCalendarDays(nowIso, 4); // Thu Oct 24 + 4 days = Mon Oct 28
  const mondayIso = `${nextMonday.isoDate}T09:00:00-07:00`;
  const slot = findFirstSlot(adjustedMinutes, mondayIso, undefined, undefined, [], 5);
  if (slot) {
    return {
      sentence: `The earliest opening that fits it is Monday, Oct 28, ${slot.startFormatted}-${slot.endFormatted}.`,
      slotCandidateIso: slot.startIso,
    };
  }

  return {
    sentence: 'The earliest opening that fits it is next week.',
  };
}

export function useChatData(): UseChatDataReturn {
  const [storeState] = usePlanStore();
  const { fixture, tasks, learnedSignals, settings } = storeState;

  // Targets derived from settings if available
  const targets = useMemo(() => {
    const dailyFocusMinutes = settings?.dailyFocusMinutes ?? fixture.targets.dailyFocusMinutes;
    const weeklyFocusMinutes = settings
      ? settings.dailyFocusMinutes * settings.workDays.length
      : fixture.targets.weeklyFocusMinutes;
    return {
      ...fixture.targets,
      dailyFocusMinutes,
      weeklyFocusMinutes,
    };
  }, [settings, fixture.targets]);

  // Derive weekly capacity
  const cap = useMemo(() => {
    return weekCapacity({
      tasks,
      targets,
      focusDoneSoFar: fixture.focusDoneSoFar,
      now: '2024-10-24T14:30:00-07:00',
    });
  }, [tasks, targets, fixture.focusDoneSoFar]);

  // Calibration factor derived from store learned signals
  const factor = learnedSignals.calibration ? 1.08 : 1.0;
  const driftLabel = learnedSignals.calibration
    ? 'Task, adjusted for your 8% drift'
    : 'Task, unadjusted';

  // Blocks for findFirstSlot
  const otherBlocks = useMemo(() => {
    return tasks.map((t) => ({ startIso: t.startIso, endIso: t.endIso }));
  }, [tasks]);

  // Seed initial 3-hour question thread
  const initialThread = useMemo<ChatMessageItem[]>(() => {
    const taskMinutes = 180; // 3 hours
    const evalResult = evaluateTaskThisWeek({
      taskMinutes,
      factor,
      capacity: cap.freeMinutes,
    });

    const slotInfo = buildSlotSentence(
      evalResult.fits,
      evalResult.adjustedMinutes,
      '2024-10-24T14:30:00-07:00',
      otherBlocks
    );

    const calculatedRows: CalculatedBoxRow[] = [
      {
        label: 'Free focus time left this week',
        value: formatMinutesToHoursMinutes(cap.freeMinutes),
      },
      {
        label: driftLabel,
        value: formatMinutesToHoursMinutes(evalResult.adjustedMinutes, true, true),
      },
    ];

    if (!evalResult.fits) {
      calculatedRows.push({
        label: 'Short by',
        value: formatMinutesToHoursMinutes(evalResult.shortMinutes),
      });
    } else {
      calculatedRows.push({
        label: 'Spare focus time',
        value: formatMinutesToHoursMinutes(evalResult.spareMinutes),
      });
    }

    const actions: ChatActionButton[] = [];
    if (!evalResult.fits) {
      actions.push({
        id: 'btn-schedule-monday',
        label: 'Schedule for Monday',
        variant: 'primary',
        type: 'schedule_monday',
      });
      actions.push({
        id: 'btn-reduce',
        label: `Reduce to ${formatMinutesToHoursMinutes(evalResult.reduceToMinutes)} instead`,
        variant: 'secondary',
        type: 'reduce',
        reduceToMinutes: evalResult.reduceToMinutes,
      });
    } else {
      actions.push({
        id: 'btn-schedule-slot',
        label: 'Schedule it',
        variant: 'primary',
        type: 'schedule_slot',
      });
    }

    return [
      {
        id: 'msg-seed-user-1',
        sender: 'user',
        text: 'Can I fit a new 3-hour task this week?',
      },
      {
        id: 'msg-seed-assistant-1',
        sender: 'assistant',
        verdict: evalResult.fits ? 'Yes, that fits this week.' : 'Not without moving something.',
        verdictType: evalResult.fits ? 'fits' : 'shortfall',
        calculated: { rows: calculatedRows },
        slotSentence: slotInfo.sentence,
        actions,
      },
    ];
  }, [factor, driftLabel, cap.freeMinutes, otherBlocks]);

  const [messages, setMessages] = useState<ChatMessageItem[]>(initialThread);

  // Sync initial thread when factor / capacity changes (e.g. toggling learned signals)
  // unless user has already added messages
  useMemo(() => {
    setMessages((prev) => {
      if (prev.length <= 2) {
        return initialThread;
      }
      return prev;
    });
  }, [initialThread]);

  // Dev simulation state
  const searchParams = new URLSearchParams(
    typeof window !== 'undefined' ? window.location.search : ''
  );
  const stateParam = searchParams.get('state');
  const status: ChatDataStatus =
    stateParam === 'loading'
      ? 'loading'
      : stateParam === 'empty'
        ? 'empty'
        : stateParam === 'error'
          ? 'error'
          : 'success';

  const onSendMessage = useCallback(
    (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;

      const userMsgId = `msg-user-${Date.now()}`;
      const assistantMsgId = `msg-assistant-${Date.now()}`;

      const userMsg: ChatMessageItem = {
        id: userMsgId,
        sender: 'user',
        text: trimmed,
      };

      const parsed = parseTaskQuestion(trimmed);
      if (!parsed) {
        const fallbackMsg: ChatMessageItem = {
          id: assistantMsgId,
          sender: 'assistant',
          text: FALLBACK_MESSAGE,
        };
        setMessages((prev) => [...prev, userMsg, fallbackMsg]);
        return;
      }

      // Evaluated response
      const evalResult = evaluateTaskThisWeek({
        taskMinutes: parsed.durationMinutes,
        factor,
        capacity: cap.freeMinutes,
      });

      const slotInfo = buildSlotSentence(
        evalResult.fits,
        evalResult.adjustedMinutes,
        '2024-10-24T14:30:00-07:00',
        otherBlocks
      );

      const calculatedRows: CalculatedBoxRow[] = [
        {
          label: 'Free focus time left this week',
          value: formatMinutesToHoursMinutes(cap.freeMinutes),
        },
        {
          label: driftLabel,
          value: formatMinutesToHoursMinutes(evalResult.adjustedMinutes, true, true),
        },
      ];

      if (!evalResult.fits) {
        calculatedRows.push({
          label: 'Short by',
          value: formatMinutesToHoursMinutes(evalResult.shortMinutes),
        });
      } else {
        calculatedRows.push({
          label: 'Spare focus time',
          value: formatMinutesToHoursMinutes(evalResult.spareMinutes),
        });
      }

      const actions: ChatActionButton[] = [];
      if (!evalResult.fits) {
        actions.push({
          id: `btn-schedule-monday-${Date.now()}`,
          label: 'Schedule for Monday',
          variant: 'primary',
          type: 'schedule_monday',
        });
        actions.push({
          id: `btn-reduce-${Date.now()}`,
          label: `Reduce to ${formatMinutesToHoursMinutes(evalResult.reduceToMinutes)} instead`,
          variant: 'secondary',
          type: 'reduce',
          reduceToMinutes: evalResult.reduceToMinutes,
        });
      } else {
        actions.push({
          id: `btn-schedule-slot-${Date.now()}`,
          label: 'Schedule it',
          variant: 'primary',
          type: 'schedule_slot',
        });
      }

      const assistantMsg: ChatMessageItem = {
        id: assistantMsgId,
        sender: 'assistant',
        verdict: evalResult.fits ? 'Yes, that fits this week.' : 'Not without moving something.',
        verdictType: evalResult.fits ? 'fits' : 'shortfall',
        calculated: { rows: calculatedRows },
        slotSentence: slotInfo.sentence,
        actions,
      };

      setMessages((prev) => [...prev, userMsg, assistantMsg]);
    },
    [factor, cap.freeMinutes, driftLabel, otherBlocks]
  );

  const onScheduleAction = useCallback(
    (messageId: string, button: ChatActionButton) => {
      setMessages((prev) =>
        prev.map((m) => {
          if (m.id === messageId) {
            const confirmation =
              button.type === 'schedule_monday'
                ? 'Task scheduled for Monday, Oct 28, 9:00 AM.'
                : 'Task scheduled for Fri, Oct 25, 1:30 PM.';
            return {
              ...m,
              actions: undefined,
              confirmation,
            };
          }
          return m;
        })
      );
    },
    []
  );

  const onReduceScope = useCallback(
    (messageId: string, reduceToMinutes: number) => {
      // 1. Remove action buttons from the originating message
      const reducedFormatted = formatMinutesToHoursMinutes(reduceToMinutes);
      const userMsgId = `msg-user-reduce-${Date.now()}`;
      const assistantMsgId = `msg-assistant-reduce-${Date.now()}`;

      // 2. Evaluate reduced duration
      const evalResult = evaluateTaskThisWeek({
        taskMinutes: reduceToMinutes,
        factor,
        capacity: cap.freeMinutes,
      });

      const slotInfo = buildSlotSentence(
        evalResult.fits,
        evalResult.adjustedMinutes,
        '2024-10-24T14:30:00-07:00',
        otherBlocks
      );

      const calculatedRows: CalculatedBoxRow[] = [
        {
          label: 'Free focus time left this week',
          value: formatMinutesToHoursMinutes(cap.freeMinutes),
        },
        {
          label: driftLabel,
          value: formatMinutesToHoursMinutes(evalResult.adjustedMinutes, true, true),
        },
        {
          label: 'Spare focus time',
          value: formatMinutesToHoursMinutes(evalResult.spareMinutes),
        },
      ];

      const assistantMsg: ChatMessageItem = {
        id: assistantMsgId,
        sender: 'assistant',
        verdict: 'Yes, that fits this week.',
        verdictType: 'fits',
        calculated: { rows: calculatedRows },
        slotSentence: slotInfo.sentence,
        actions: [
          {
            id: `btn-schedule-it-${Date.now()}`,
            label: 'Schedule it',
            variant: 'primary',
            type: 'schedule_slot',
          },
        ],
      };

      setMessages((prev) => [
        ...prev.map((m) => (m.id === messageId ? { ...m, actions: undefined } : m)),
        {
          id: userMsgId,
          sender: 'user',
          text: `Reduce to ${reducedFormatted}`,
        },
        assistantMsg,
      ]);
    },
    [factor, cap.freeMinutes, driftLabel, otherBlocks]
  );

  const onReset = useCallback(() => {
    setMessages(initialThread);
  }, [initialThread]);

  const isManualMode = settings?.autonomyMode === 'manual';

  return {
    status,
    messages: status === 'empty' ? [] : messages,
    error: status === 'error' ? 'Failed to synchronize chat history.' : undefined,
    isManualMode,
    onSendMessage,
    onScheduleAction,
    onReduceScope,
    onReset,
  };
}
