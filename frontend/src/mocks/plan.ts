/**
 * Metis Plan Screen Primitive Mock Fixtures
 * Adheres strictly to AGENTS.md Section 3:
 * - Primitive data only
 * - ISO timestamps with timezone offsets (-07:00)
 */

export interface ScheduleBlockPrimitive {
  id: string;
  title: string;
  type: 'completed' | 'calendar_event' | 'buffer' | 'task';
  startIso: string;
  endIso: string;
  tag?: string;
  ticketId?: string;
  project?: string;
  pushesPastTarget?: boolean;
}

export interface PlanFixture {
  dayStartIso: string;
  dayEndIso: string;
  mockCurrentTimeIso: string;
  workingHoursText: string;
  fixedBlocks: ScheduleBlockPrimitive[];
}

export const planFixture: PlanFixture = {
  dayStartIso: '2024-10-24T09:00:00-07:00', // 9:00 AM
  dayEndIso: '2024-10-24T18:00:00-07:00', // 6:00 PM
  mockCurrentTimeIso: '2024-10-24T14:30:00-07:00', // 2:30 PM
  workingHoursText: '9:00 AM–6:00 PM',
  fixedBlocks: [
    {
      id: 'block-morning-focus',
      title: 'Morning Focus',
      type: 'completed',
      startIso: '2024-10-24T09:00:00-07:00',
      endIso: '2024-10-24T12:12:00-07:00', // 192 min = 3h 12m
      tag: 'Done',
    },
    {
      id: 'block-lunch',
      title: 'Lunch',
      type: 'calendar_event',
      startIso: '2024-10-24T12:30:00-07:00',
      endIso: '2024-10-24T13:30:00-07:00', // 60 min
      tag: 'Break',
    },
    {
      id: 'block-prior-focus',
      title: 'Review & Sync',
      type: 'completed',
      startIso: '2024-10-24T13:30:00-07:00',
      endIso: '2024-10-24T14:30:00-07:00', // 60 min = 1h 00m
      tag: 'Done',
    },
    {
      id: 'block-buffer',
      title: 'Transition Buffer',
      type: 'buffer',
      startIso: '2024-10-24T15:56:00-07:00',
      endIso: '2024-10-24T16:00:00-07:00', // 4 min (< 10 min, unhatched)
      tag: '4m Buffer',
    },
  ],
};

