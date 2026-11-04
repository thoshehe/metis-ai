/**
 * Metis Stats Screen Primitive Mock Fixtures
 * Strictly adheres to AGENTS.md Section 3:
 * - Primitives only (no derived calculations in mock)
 * - ISO timestamps with timezone offsets (-07:00) where applicable
 * - Placeholders marked only for engine-calculated runtime values
 */

export interface FinishedDayPrimitive {
  dayKey: 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun';
  label: string;
  dateStr: string;
  actualMinutes: number; // Mon: 390, Tue: 360, Wed: 450, Sat: 0, Sun: 0
}

export interface TimeOfDayCompletionPrimitive {
  period: 'morning' | 'afternoon' | 'evening';
  label: string;
  completed: number;
  planned: number;
}

export interface StatsFixture {
  calibration: {
    factor: number; // 1.08 -> 8% longer than estimate
    totalTasks: number; // 26
    evidenceLabel: string; // 'High evidence'
  };
  monthly: {
    focusMinutes: number; // 5880 = 98h
    targetMinutes: number; // 7800 = 130h
  };
  completion: {
    completedBlocks: number; // 28
    totalBlocks: number; // 31
  };
  onTimeStarts: {
    onTimeCount: number; // 23
    evaluatedCount: number; // 28
    thresholdMinutes: number; // 15
  };
  weeklyFinishedDays: FinishedDayPrimitive[];
  fridayBaselineScheduledMinutes: number; // 285m = 4h 45m
  dailyTargetMinutes: number; // 360m = 6h
  timeOfDayCompletion: TimeOfDayCompletionPrimitive[];
  settings: {
    minBlocksForEvidence: number; // 6
  };
}

export const statsFixture: StatsFixture = {
  calibration: {
    factor: 1.08,
    totalTasks: 26,
    evidenceLabel: 'High evidence',
  },
  monthly: {
    focusMinutes: 5880, // 98h
    targetMinutes: 7800, // 130h
  },
  completion: {
    completedBlocks: 28,
    totalBlocks: 31,
  },
  onTimeStarts: {
    onTimeCount: 23,
    evaluatedCount: 28,
    thresholdMinutes: 15,
  },
  weeklyFinishedDays: [
    { dayKey: 'mon', label: 'Mon', dateStr: 'Oct 21', actualMinutes: 390 }, // 6h 30m (+30m over 6h)
    { dayKey: 'tue', label: 'Tue', dateStr: 'Oct 22', actualMinutes: 360 }, // 6h 00m (target met)
    { dayKey: 'wed', label: 'Wed', dateStr: 'Oct 23', actualMinutes: 450 }, // 7h 30m (+1h 30m over 6h)
    { dayKey: 'sat', label: 'Sat', dateStr: 'Oct 26', actualMinutes: 0 },
    { dayKey: 'sun', label: 'Sun', dateStr: 'Oct 27', actualMinutes: 0 },
  ],
  fridayBaselineScheduledMinutes: 285, // 4h 45m (under-allocated without Model Review)
  dailyTargetMinutes: 360, // 6h
  timeOfDayCompletion: [
    { period: 'morning', label: 'Morning', completed: 14, planned: 15 },
    { period: 'afternoon', label: 'Afternoon', completed: 10, planned: 11 },
    { period: 'evening', label: 'Evening', completed: 4, planned: 5 }, // 5 < 6 -> Low data
  ],
  settings: {
    minBlocksForEvidence: 6,
  },
};
