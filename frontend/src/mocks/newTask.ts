/**
 * Primitive Mock Fixtures for Metis New Task Screen
 * Adheres strictly to AGENTS.md Section 3:
 * - Primitive data only
 * - ISO timestamps with timezone offsets (-07:00)
 * - Pure data fixtures for 'fits' and 'shortfall' scenarios
 */

export interface ProjectPrimitive {
  id: string;
  name: string;
}

export interface DependencyPrimitive {
  id: string;
  ticketId: string;
  title: string;
}

export interface OtherOptionPrimitive {
  id: string;
  startIso: string;
  endIso: string;
  alignmentNote: string;
  tag: string;
  isAfterDeadline: boolean;
}

export interface ResolutionOptionPrimitive {
  id: string;
  type: 'move_deadline' | 'reduce_scope' | 'move_tasks';
  title: string;
  description: string;
  badge?: string;
  shifts?: string[];
}

export interface NewTaskScenarioFixture {
  initialTitle: string;
  projectId: string;
  priority: 'low' | 'medium' | 'high';
  estimateMinutes: number;
  calibrationFactor: number;
  deadlineIso: string;
  deadlinePolicy: 'hard' | 'flexible';
  freeFocusMinutes: number; // Capacity before deadline
  proposedSlot?: {
    startIso: string;
    endIso: string;
  };
  calendarConflicts: number;
  metisSays: [string, string];
  otherOptions?: OtherOptionPrimitive[];
  resolutionOptions?: ResolutionOptionPrimitive[];
  initialNotes: string;
  dependencies: DependencyPrimitive[];
}

export interface NewTaskFixture {
  projects: ProjectPrimitive[];
  fits: NewTaskScenarioFixture;
  shortfall: NewTaskScenarioFixture;
}

export const newTaskFixture: NewTaskFixture = {
  projects: [
    { id: 'proj-core', name: 'Metis Core · Platform v3' },
    { id: 'proj-sync', name: 'Product Sync' },
    { id: 'proj-engine', name: 'Workload Engine' },
  ],
  fits: {
    initialTitle: 'Draft architecture RFC for distributed indexer',
    projectId: 'proj-core',
    priority: 'high',
    estimateMinutes: 90,
    calibrationFactor: 1.08, // tasks run ~8% over
    deadlineIso: '2024-10-25T17:00:00-07:00', // Fri, Oct 25, 5:00 PM
    deadlinePolicy: 'hard',
    freeFocusMinutes: 620, // 10h 20m
    proposedSlot: {
      startIso: '2024-10-25T09:30:00-07:00',
      endIso: '2024-10-25T11:15:00-07:00',
    },
    calendarConflicts: 0,
    metisSays: [
      'Friday morning offers unbroken peak focus time right before your afternoon syncs.',
      'Slotting this immediately after your 15-minute standup keeps your context switching low.',
    ],
    otherOptions: [
      {
        id: 'opt-afternoon',
        startIso: '2024-10-25T14:00:00-07:00',
        endIso: '2024-10-25T15:45:00-07:00',
        alignmentNote: 'Normal alignment · Afternoon cognitive dip',
        tag: 'Fits schedule',
        isAfterDeadline: false,
      },
      {
        id: 'opt-monday',
        startIso: '2024-10-28T09:30:00-07:00',
        endIso: '2024-10-28T11:15:00-07:00',
        alignmentNote: 'Post-weekend execution',
        tag: 'After deadline',
        isAfterDeadline: true,
      },
    ],
    initialNotes:
      '- Reference consensus benchmark from sprint #482\n- Target node throughput: 14k events/sec\n- Include memory fragmentation trade-off matrix',
    dependencies: [
      {
        id: 'dep-482',
        ticketId: '482',
        title: 'AI Research Sprint',
      },
    ],
  },
  shortfall: {
    initialTitle: 'Write evaluation report',
    projectId: 'proj-core',
    priority: 'high',
    estimateMinutes: 360, // 6h
    calibrationFactor: 1.08,
    deadlineIso: '2024-10-25T12:00:00-07:00', // Fri, Oct 25, 12:00 PM
    deadlinePolicy: 'hard',
    freeFocusMinutes: 228, // 3h 48m
    calendarConflicts: 0,
    metisSays: [
      'Your requested deadline leaves 3h 48m of free focus capacity before Friday noon.',
      'This task requires 6h 29m of focus time, leaving a 2h 41m shortfall.',
    ],
    resolutionOptions: [
      {
        id: 'res-move-deadline',
        type: 'move_deadline',
        title: 'Move deadline to Mon, Oct 28, 12:00 PM',
        description:
          'Fits with 2h 10m spare focus time. Retains priority order across all current active deliverables.',
        badge: 'Recommended',
      },
      {
        id: 'res-reduce-scope',
        type: 'reduce_scope',
        title: 'Reduce scope to ~3h 21m',
        description:
          'Fits before deadline without moving other work. Flags verification section 3 as post-MVP phase.',
      },
      {
        id: 'res-move-tasks',
        type: 'move_tasks',
        title: 'Make room by moving other tasks',
        description:
          'Move Model Review (1h 45m) and Stakeholder Update (45m) later; opens 2h 30m slot.',
        shifts: [
          'Shift 1: Model Review → Fri 3:30 PM',
          'Shift 2: Stakeholder Update → Mon 10:00 AM',
        ],
      },
    ],
    initialNotes:
      '- Synthesize Q3 accuracy metrics and outlier log\n- Draft executive summary for engineering council\n- Highlight throughput bottlenecks and mitigation path',
    dependencies: [
      {
        id: 'dep-482',
        ticketId: '482',
        title: 'AI Research Sprint',
      },
    ],
  },
};

