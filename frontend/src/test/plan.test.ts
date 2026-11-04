import { describe, it, expect } from 'vitest';
import { layoutBlocks, calculateNowPercent, LayoutBlockInput } from '../data/plan';

describe('Plan Timeline Layout Helper', () => {
  const dayStartIso = '2024-10-24T09:00:00-07:00'; // 9:00 AM
  const dayEndIso = '2024-10-24T18:00:00-07:00'; // 6:00 PM (540 total minutes)

  it('calculates correct vertical percentage offsets and heights for schedule blocks', () => {
    const blocks: LayoutBlockInput[] = [
      {
        id: 'b-morning',
        title: 'Morning Focus',
        type: 'completed',
        startIso: '2024-10-24T09:00:00-07:00',
        endIso: '2024-10-24T12:12:00-07:00', // 192 min
      },
      {
        id: 'b-lunch',
        title: 'Lunch',
        type: 'calendar_event',
        startIso: '2024-10-24T12:30:00-07:00', // 210 min offset
        endIso: '2024-10-24T13:30:00-07:00', // 60 min duration
        tag: 'Break',
      },
      {
        id: 'b-prior',
        title: 'Review & Sync',
        type: 'completed',
        startIso: '2024-10-24T13:30:00-07:00', // 270 min offset
        endIso: '2024-10-24T14:30:00-07:00', // 60 min duration
      },
      {
        id: 'b-sprint',
        title: 'AI Research Sprint',
        type: 'task',
        startIso: '2024-10-24T14:30:00-07:00', // 330 min offset
        endIso: '2024-10-24T15:56:00-07:00', // 86 min duration
      },
      {
        id: 'b-buffer',
        title: 'Buffer',
        type: 'buffer',
        startIso: '2024-10-24T15:56:00-07:00', // 416 min offset
        endIso: '2024-10-24T16:00:00-07:00', // 4 min duration
      },
      {
        id: 'b-review',
        title: 'Model Review',
        type: 'task',
        startIso: '2024-10-24T16:00:00-07:00', // 420 min offset
        endIso: '2024-10-24T17:45:00-07:00', // 105 min duration
      },
    ];

    const result = layoutBlocks(blocks, dayStartIso, dayEndIso);

    expect(result).toHaveLength(6);

    // Morning Focus: top 0%, height 35.56%
    expect(result[0].topPercent).toBe(0);
    expect(result[0].heightPercent).toBe(35.56);
    expect(result[0].durationMinutes).toBe(192);

    // Lunch: top 38.89%, height 11.11%
    expect(result[1].topPercent).toBe(38.89);
    expect(result[1].heightPercent).toBe(11.11);
    expect(result[1].durationMinutes).toBe(60);

    // Review & Sync: top 50%, height 11.11%
    expect(result[2].topPercent).toBe(50);
    expect(result[2].heightPercent).toBe(11.11);
    expect(result[2].durationMinutes).toBe(60);

    // Sprint: top 61.11%, height 15.93%
    expect(result[3].topPercent).toBe(61.11);
    expect(result[3].heightPercent).toBe(15.93);
    expect(result[3].durationMinutes).toBe(86);

    // Buffer: top 77.04%, height 0.74%
    expect(result[4].topPercent).toBe(77.04);
    expect(result[4].heightPercent).toBe(0.74);
    expect(result[4].durationMinutes).toBe(4);

    // Model Review: top 77.78%, height 19.44%
    expect(result[5].topPercent).toBe(77.78);
    expect(result[5].heightPercent).toBe(19.44);
    expect(result[5].durationMinutes).toBe(105);
  });

  it('calculates the current time "now" line percentage position', () => {
    // Current time at 2:30 PM (14:30) is 330 minutes after 9:00 AM in a 540 min day
    // (330 / 540) * 100 = 61.11%
    const nowPercent = calculateNowPercent(
      '2024-10-24T14:30:00-07:00',
      dayStartIso,
      dayEndIso
    );
    expect(nowPercent).toBe(61.11);
  });
});

