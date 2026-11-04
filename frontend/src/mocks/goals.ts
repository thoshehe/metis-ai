/**
 * Metis Goals Screen Primitive Mock Fixtures
 * Strictly adheres to AGENTS.md Section 3:
 * - Primitive data only (no derived calculations in mock)
 * - ISO timestamps with timezone offsets (-07:00)
 * - Placeholders marked only for engine-calculated runtime values
 */

export interface GoalPrimitive {
  id: string;
  title: string;
  totalEffortMinutes: number;
  doneMinutes: number; // PLACEHOLDER: replaced by the workload engine
  dueIso: string;
}

export interface GoalsFixture {
  settings: {
    weeklyGoalCapacityMinutes: number; // User setting: 1200m = 20h
    atRiskRatio: number; // Engine setting: 0.75
  };
  mockNowIso: string; // 2024-10-24T14:30:00-07:00
  goals: GoalPrimitive[];
}

export const goalsFixture: GoalsFixture = {
  settings: {
    weeklyGoalCapacityMinutes: 1200,
    atRiskRatio: 0.75,
  },
  mockNowIso: '2024-10-24T14:30:00-07:00',
  goals: [
    {
      id: 'goal-1',
      title: 'Publish the evaluation paper',
      totalEffortMinutes: 3600,
      doneMinutes: 1440, // PLACEHOLDER: replaced by the workload engine
      dueIso: '2024-12-13T17:00:00-07:00',
    },
    {
      id: 'goal-2',
      title: 'Ship Metis v1 beta',
      totalEffortMinutes: 4800,
      doneMinutes: 1200, // PLACEHOLDER: replaced by the workload engine
      dueIso: '2024-11-29T17:00:00-07:00',
    },
    {
      id: 'goal-3',
      title: 'Learn Rust basics',
      totalEffortMinutes: 1440,
      doneMinutes: 144, // PLACEHOLDER: replaced by the workload engine
      dueIso: '2024-11-08T17:00:00-07:00',
    },
  ],
};

