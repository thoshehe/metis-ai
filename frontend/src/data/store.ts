import { useSyncExternalStore } from 'react';
import { homeFixture, HomeTaskPrimitive, HomeFixture } from '../mocks/home';
import { findFirstSlot } from '../lib/metis/findFirstSlot';

export interface LearnedSignalsState {
  calibration: boolean; // default: true (1.08 factor); when false: 1.0 (unadjusted)
  timeOfDay: boolean;   // default: true
  onTimeStarts: boolean;// default: true
}

export type AutonomyMode = 'manual' | 'suggest' | 'auto';
export type DayOfWeek = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';

export interface WorkHours {
  start: string; // e.g. "09:00"
  end: string;   // e.g. "18:00"
}

export interface BreakHours {
  start: string; // e.g. "12:30"
  end: string;   // e.g. "13:30"
}

export interface SettingsState {
  autonomyMode: AutonomyMode;
  alwaysAskEventsWithOthers: boolean;
  workDays: DayOfWeek[];
  workingHours: WorkHours;
  breakHours: BreakHours;
  bufferMinutes: number;
  dailyFocusMinutes: number;
  timeZone: string;
  googleCalendarConnected: boolean;
  suggestionMarginMinutes: number;
  fitToleranceMinutes: number;
}

export interface PlanStoreState {
  fixture: HomeFixture;
  tasks: HomeTaskPrimitive[];
  suggestionDismissed: boolean;
  suggestionAccepted: boolean;
  completedTasksExtraMinutes: number;
  learnedSignals: LearnedSignalsState;
  settings: SettingsState;
}

/**
 * Creates initial in-memory mock plan state seeded from src/mocks/home.ts.
 * Reset on page reload with zero persistence.
 */
export function createInitialState(): PlanStoreState {
  return {
    fixture: {
      ...homeFixture,
      targets: { ...homeFixture.targets },
      focusDoneSoFar: { ...homeFixture.focusDoneSoFar },
    },
    tasks: homeFixture.tasks.map((t) => ({ ...t })),
    suggestionDismissed: false,
    suggestionAccepted: false,
    completedTasksExtraMinutes: 0,
    learnedSignals: {
      calibration: true,
      timeOfDay: true,
      onTimeStarts: true,
    },
    settings: {
      autonomyMode: 'suggest',
      alwaysAskEventsWithOthers: true,
      workDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
      workingHours: { start: '09:00', end: '18:00' },
      breakHours: { start: '12:30', end: '13:30' },
      bufferMinutes: 10,
      dailyFocusMinutes: 360,
      timeZone: 'PDT (UTC-7), detected automatically',
      googleCalendarConnected: true,
      suggestionMarginMinutes: 10,
      fitToleranceMinutes: 10,
    },
  };
}

let currentState: PlanStoreState = createInitialState();
const listeners = new Set<() => void>();

function emitChange() {
  for (const listener of listeners) {
    listener();
  }
}

export function subscribeToPlanStore(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function getPlanStoreSnapshot(): PlanStoreState {
  return currentState;
}

export const planStoreActions = {
  /**
   * Accepts moving Model Review (task-483) to Friday 10:45 AM (derived via findFirstSlot).
   */
  acceptMove() {
    const targetTask = currentState.tasks.find((t) => t.id === 'task-483');
    const otherBlocks = currentState.tasks
      .filter((t) => t.id !== 'task-483')
      .map((t) => ({ startIso: t.startIso, endIso: t.endIso }));
    const slot = findFirstSlot(
      targetTask ? targetTask.plannedMinutes : 105,
      '2024-10-24T14:30:00-07:00',
      undefined,
      undefined,
      otherBlocks
    );

    const newStartIso = slot ? slot.startIso : '2024-10-25T10:45:00-07:00';
    const newEndIso = slot ? slot.endIso : '2024-10-25T12:30:00-07:00';

    currentState = {
      ...currentState,
      suggestionAccepted: true,
      tasks: currentState.tasks.map((t) => {
        if (t.id === 'task-483') {
          return {
            ...t,
            startIso: newStartIso,
            endIso: newEndIso,
            pushesPastTarget: false,
          };
        }
        return t;
      }),
    };
    emitChange();
  },

  /**
   * Dismisses the suggested rebalance action.
   */
  dismissSuggestion() {
    currentState = {
      ...currentState,
      suggestionDismissed: true,
    };
    emitChange();
  },

  /**
   * Marks a task completed, adding its remaining minutes to done,
   * and promotes the next scheduled task to in_progress.
   */
  markComplete(taskId: string) {
    let extraDoneDelta = 0;
    const updatedTasks = currentState.tasks.map((t) => {
      if (t.id === taskId) {
        const left = Math.max(0, t.plannedMinutes - t.doneMinutes);
        extraDoneDelta += left;
        return {
          ...t,
          status: 'completed' as const,
          doneMinutes: t.plannedMinutes,
        };
      }
      return t;
    });

    const nextTask = updatedTasks.find((t) => t.status === 'scheduled');
    const finalTasks = nextTask
      ? updatedTasks.map((t) =>
          t.id === nextTask.id ? { ...t, status: 'in_progress' as const } : t
        )
      : updatedTasks;

    currentState = {
      ...currentState,
      tasks: finalTasks,
      completedTasksExtraMinutes: currentState.completedTasksExtraMinutes + extraDoneDelta,
    };
    emitChange();
  },

  /**
   * Toggles a learned signal on or off (session only).
   */
  toggleLearnedSignal(signalId: keyof LearnedSignalsState) {
    currentState = {
      ...currentState,
      learnedSignals: {
        ...currentState.learnedSignals,
        [signalId]: !currentState.learnedSignals[signalId],
      },
    };
    emitChange();
  },

  /**
   * Sets a learned signal state explicitly.
   */
  setLearnedSignal(signalId: keyof LearnedSignalsState, enabled: boolean) {
    currentState = {
      ...currentState,
      learnedSignals: {
        ...currentState.learnedSignals,
        [signalId]: enabled,
      },
    };
    emitChange();
  },

  /**
   * Sets the autonomy mode ('manual' | 'suggest_only' | 'auto_schedule').
   */
  setAutonomyMode(mode: AutonomyMode) {
    currentState = {
      ...currentState,
      settings: {
        ...currentState.settings,
        autonomyMode: mode,
      },
    };
    emitChange();
  },

  /**
   * Sets work days array (e.g. ['mon', 'tue', 'wed', 'thu', 'fri']).
   */
  setWorkDays(days: DayOfWeek[]) {
    currentState = {
      ...currentState,
      settings: {
        ...currentState.settings,
        workDays: days,
      },
    };
    emitChange();
  },

  /**
   * Sets working hours window.
   */
  setWorkingHours(hours: WorkHours) {
    currentState = {
      ...currentState,
      settings: {
        ...currentState.settings,
        workingHours: hours,
      },
    };
    emitChange();
  },

  /**
   * Sets break hours window.
   */
  setBreakHours(breakH: BreakHours) {
    currentState = {
      ...currentState,
      settings: {
        ...currentState.settings,
        breakHours: breakH,
      },
    };
    emitChange();
  },

  /**
   * Sets buffer between tasks (0, 5, 10, 15 min).
   */
  setBufferMinutes(buffer: number) {
    currentState = {
      ...currentState,
      settings: {
        ...currentState.settings,
        bufferMinutes: buffer,
      },
    };
    emitChange();
  },

  /**
   * Sets daily focus target in minutes.
   */
  setDailyFocusMinutes(mins: number) {
    currentState = {
      ...currentState,
      settings: {
        ...currentState.settings,
        dailyFocusMinutes: mins,
      },
    };
    emitChange();
  },

  /**
   * Toggles or sets Google Calendar connection status.
   */
  setGoogleCalendarConnected(connected: boolean) {
    currentState = {
      ...currentState,
      settings: {
        ...currentState.settings,
        googleCalendarConnected: connected,
      },
    };
    emitChange();
  },

  /**
   * Resets the store back to initial mock fixtures.
   */
  resetStore() {
    currentState = createInitialState();
    emitChange();
  },
};

/**
 * React hook subscribing to the shared in-memory plan store.
 */
export function usePlanStore(): [PlanStoreState, typeof planStoreActions] {
  const state = useSyncExternalStore(
    subscribeToPlanStore,
    getPlanStoreSnapshot,
    getPlanStoreSnapshot
  );
  return [state, planStoreActions];
}

