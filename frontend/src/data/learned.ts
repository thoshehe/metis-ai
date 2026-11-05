import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { statsFixture, StatsFixture } from '../mocks/stats';
import { usePlanStore, LearnedSignalsState } from './store';

export type EvidenceLevel = 'High' | 'Medium' | 'Low' | 'Still learning';

export interface EvidenceThresholds {
  high: number;
  medium: number;
  low: number;
}

export type LearnedDataStatus = 'loading' | 'empty' | 'error' | 'success';

export interface LearnedSignal {
  id: 'calibration' | 'timeOfDay' | 'onTimeStarts' | 'evening';
  sentence: string;
  evidence: string;
  checked: boolean;
  disabled: boolean;
  isDashed: boolean;
  ariaDisabledReason?: string;
}

export interface DerivedLearnedData {
  header: {
    title: string;
    subtitle: string;
  };
  signals: LearnedSignal[];
  footnote: string;
}

export interface UseLearnedDataReturn {
  status: LearnedDataStatus;
  data: DerivedLearnedData | null;
  toggleSignal: (id: 'calibration' | 'timeOfDay' | 'onTimeStarts' | 'evening') => void;
  error?: string;
}

/**
 * Pure helper determining evidence level based on sample size n and thresholds.
 * Thresholds: High >= 25, Medium >= 10, Low >= 6, Still learning < 6.
 */
export function evidenceLevel(
  n: number,
  thresholds: EvidenceThresholds
): EvidenceLevel {
  if (n >= thresholds.high) return 'High';
  if (n >= thresholds.medium) return 'Medium';
  if (n >= thresholds.low) return 'Low';
  return 'Still learning';
}

/**
 * Pure selector deriving the 4 learned signals from mock statistics and store toggle states.
 * All counts and evidence labels are derived from data, never typed.
 */
export function deriveLearnedSignals(
  fixture: StatsFixture,
  storeSignals: LearnedSignalsState
): LearnedSignal[] {
  const thresholds = fixture.settings.evidenceThresholds;

  // Signal 1: Estimation calibration
  const overagePct = Math.round((fixture.calibration.factor - 1) * 100);
  const calibrationLevel = evidenceLevel(fixture.calibration.totalTasks, thresholds);
  const signal1: LearnedSignal = {
    id: 'calibration',
    sentence: `Your tasks run about ${overagePct}% over your estimates.`,
    evidence: `${calibrationLevel} evidence · ${fixture.calibration.totalTasks} tasks`,
    checked: storeSignals.calibration,
    disabled: false,
    isDashed: false,
  };

  // Signal 2: Finish most blocks scheduled before 5 PM (morning 14/15 + afternoon 10/11)
  const morning = fixture.timeOfDayCompletion.find((p) => p.period === 'morning') || {
    completed: 0,
    planned: 0,
  };
  const afternoon = fixture.timeOfDayCompletion.find((p) => p.period === 'afternoon') || {
    completed: 0,
    planned: 0,
  };
  const completedBefore5 = morning.completed + afternoon.completed; // 24
  const plannedBefore5 = morning.planned + afternoon.planned; // 26
  const before5Level = evidenceLevel(plannedBefore5, thresholds);
  const signal2: LearnedSignal = {
    id: 'timeOfDay',
    sentence: 'You finish most blocks scheduled before 5 PM.',
    evidence: `${before5Level} evidence · ${completedBefore5} of ${plannedBefore5} blocks`,
    checked: storeSignals.timeOfDay,
    disabled: false,
    isDashed: false,
  };

  // Signal 3: On-time starts (23 of 28 blocks)
  const onTimeCount = fixture.onTimeStarts.onTimeCount;
  const onTimeTotal = fixture.onTimeStarts.evaluatedCount;
  const onTimeLevel = evidenceLevel(onTimeTotal, thresholds);
  const signal3: LearnedSignal = {
    id: 'onTimeStarts',
    sentence: 'You start most blocks on time.',
    evidence: `${onTimeLevel} evidence · ${onTimeCount} of ${onTimeTotal} blocks`,
    checked: storeSignals.onTimeStarts,
    disabled: false,
    isDashed: false,
  };

  // Signal 4: Evening work (still learning, 5 blocks vs 6 threshold)
  const evening = fixture.timeOfDayCompletion.find((p) => p.period === 'evening') || {
    completed: 0,
    planned: 0,
  };
  const eveningNeeded = Math.max(0, thresholds.low - evening.planned);
  const signal4: LearnedSignal = {
    id: 'evening',
    sentence: 'Evening work: still learning.',
    evidence: `Needs ${eveningNeeded} more ${eveningNeeded === 1 ? 'block' : 'blocks'}`,
    checked: false,
    disabled: true,
    isDashed: true,
    ariaDisabledReason: `Needs ${eveningNeeded} more ${eveningNeeded === 1 ? 'block' : 'blocks'}`,
  };

  return [signal1, signal2, signal3, signal4];
}

/**
 * Data hook for the "What Metis learned" screen.
 * Reads existing primitives from src/mocks/stats.ts and syncs active signal state with usePlanStore.
 */
export function useLearnedData(): UseLearnedDataReturn {
  const [storeState, storeActions] = usePlanStore();
  const location = useLocation();

  // Parse dev simulation states: ?state=loading|empty|error
  const searchParams = useMemo(() => new URLSearchParams(location.search), [location.search]);
  const stateQuery = import.meta.env.DEV ? searchParams.get('state') : null;

  const status: LearnedDataStatus = useMemo(() => {
    if (stateQuery === 'loading') return 'loading';
    if (stateQuery === 'empty') return 'empty';
    if (stateQuery === 'error') return 'error';
    return 'success';
  }, [stateQuery]);

  const data: DerivedLearnedData | null = useMemo(() => {
    if (status !== 'success') return null;

    const signals = deriveLearnedSignals(statsFixture, storeState.learnedSignals);

    return {
      header: {
        title: 'What Metis learned',
        subtitle: "Metis uses these when it suggests time slots. Turn off anything that's wrong.",
      },
      signals,
      footnote: 'Metis keeps learning as you complete tasks.',
    };
  }, [status, storeState.learnedSignals]);

  const toggleSignal = (id: 'calibration' | 'timeOfDay' | 'onTimeStarts' | 'evening') => {
    if (id === 'evening') {
      // Disabled row never changes state and ignores interactions
      return;
    }
    // NOTE: Signals 2 (time of day preference) and 3 (on-time starts) persist their state in the store but have no visible effect until the engine exists.
    storeActions.toggleLearnedSignal(id);
  };

  return {
    status,
    data,
    toggleSignal,
    error: status === 'error' ? 'Failed to synchronize learned patterns.' : undefined,
  };
}

