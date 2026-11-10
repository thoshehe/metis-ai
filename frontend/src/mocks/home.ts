/**
 * Metis Home Screen Primitive Mock Fixtures
 * Strictly adheres to AGENTS.md Section 3:
 * - Primitive data only (no derived calculations in mock)
 * - ISO timestamps with timezone offsets (-07:00)
 * - Placeholders marked only for engine-calculated runtime values
 */

export interface HomeTaskPrimitive {
  id: string;
  ticketId: string;
  title: string;
  project: string;
  status: 'in_progress' | 'scheduled' | 'completed';
  startIso: string;
  endIso: string;
  plannedMinutes: number;
  doneMinutes: number; // PLACEHOLDER: replaced by the workload engine
  pushesPastTarget?: boolean;
}

export interface HomeSuggestedActionPrimitive {
  id: string;
  targetTaskId: string;
  title: string;
  newStartIso: string;
  newEndIso: string;
}

export interface HomeFixture {
  user: {
    name: string;
    greeting: string;
  };
  targets: {
    dailyFocusMinutes: number; // User setting: 6h = 360m
    weeklyFocusMinutes: number; // User setting: 30h = 1800m
    monthlyFocusMinutes: number; // User setting: 130h = 7800m
    fitToleranceMinutes: number; // User setting: 10m tolerance threshold
    suggestionMarginMinutes: number; // Mock setting: 10m suggestion margin
  };
  focusDoneSoFar: {
    todayMinutes: number; // PLACEHOLDER: replaced by the workload engine (282m = 4h 42m)
    weekMinutes: number; // PLACEHOLDER: replaced by the workload engine (1450m = 24h 10m)
    monthMinutes: number; // PLACEHOLDER: replaced by the workload engine (5880m = 98h)
  };
  tasks: HomeTaskPrimitive[];
  suggestedAction: HomeSuggestedActionPrimitive | null;
}

export const homeFixture: HomeFixture = {
  user: {
    name: 'Alex',
    greeting: 'Good afternoon',
  },
  targets: {
    dailyFocusMinutes: 360,
    weeklyFocusMinutes: 1800,
    monthlyFocusMinutes: 7800,
    fitToleranceMinutes: 10,
    suggestionMarginMinutes: 10,
  },
  focusDoneSoFar: {
    todayMinutes: 252, // PLACEHOLDER: replaced by the workload engine (252m = 4h 12m)
    weekMinutes: 1452, // PLACEHOLDER: replaced by the workload engine (Mon 390 + Tue 360 + Wed 450 + Thu 252 = 1452m = 24h 12m)
    monthMinutes: 5880, // PLACEHOLDER: replaced by the workload engine
  },
  tasks: [
    {
      id: 'task-482',
      ticketId: '482',
      title: 'AI Research Sprint',
      project: 'Metis Core',
      status: 'in_progress',
      startIso: '2024-10-24T12:30:00-07:00',
      endIso: '2024-10-24T17:00:00-07:00',
      plannedMinutes: 270,
      doneMinutes: 184, // PLACEHOLDER: replaced by the workload engine
      pushesPastTarget: false,
    },
    {
      id: 'task-483',
      ticketId: '483',
      title: 'Model Review',
      project: 'Metis Core',
      status: 'scheduled',
      startIso: '2024-10-24T16:00:00-07:00',
      endIso: '2024-10-24T17:45:00-07:00',
      plannedMinutes: 105,
      doneMinutes: 0,
      pushesPastTarget: true,
    },
    {
      id: 'task-484',
      ticketId: '484',
      title: 'Stakeholder Update',
      project: 'Product Sync',
      status: 'scheduled',
      startIso: '2024-10-25T10:00:00-07:00',
      endIso: '2024-10-25T10:45:00-07:00',
      plannedMinutes: 45,
      doneMinutes: 0,
      pushesPastTarget: false,
    },
  ],
  suggestedAction: {
    id: 'suggest-move-483',
    targetTaskId: 'task-483',
    title: 'Move Model Review to Fri, Oct 25, 10:45 AM.',
    newStartIso: '2024-10-25T10:45:00-07:00',
    newEndIso: '2024-10-25T12:30:00-07:00',
  },
};

