/**
 * Metis New Goal Screen Primitive Mock Fixtures
 * Strictly adheres to AGENTS.md Section 3:
 * - Primitive data only (no derived calculations in mock)
 * - ISO timestamps with timezone offsets (-07:00)
 * - Placeholders marked only for engine-calculated runtime values
 */

// NOTE: capacity here is a fixture per scenario and is not connected to the Goals list until the engine exists.

export interface TaskSplitTemplatePrimitive {
  title: string;
  percent: number;
}

export interface NewGoalScenarioFixture {
  freeMinutesPerWeek: number;
}

export interface NewGoalFixture {
  defaultGoal: {
    title: string;
    effortMinutes: number; // 1200m = 20h
    targetDate: string; // '2024-11-15'
  };
  calibrationFactor: number; // 1.08 -> ~8% overrun
  mockNowIso: string; // '2024-10-24T14:30:00-07:00'
  scenarios: {
    fits: NewGoalScenarioFixture;
    shortfall: NewGoalScenarioFixture;
  };
  taskSplitTemplates: TaskSplitTemplatePrimitive[];
}

export const newGoalFixture: NewGoalFixture = {
  defaultGoal: {
    title: 'Prepare conference talk',
    effortMinutes: 1200, // 20 hours
    targetDate: '2024-11-15', // Fri Nov 15 2024
  },
  calibrationFactor: 1.08,
  mockNowIso: '2024-10-24T14:30:00-07:00',
  scenarios: {
    fits: {
      freeMinutesPerWeek: 540, // 9 hours / week free focus time
    },
    shortfall: {
      freeMinutesPerWeek: 180, // 3 hours / week free focus time
    },
  },
  taskSplitTemplates: [
    { title: 'Outline and structure', percent: 25 },
    { title: 'Draft the talk', percent: 35 },
    { title: 'Rehearse', percent: 25 },
    { title: 'Review and polish', percent: 15 },
  ],
};

