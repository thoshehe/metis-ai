import { describe, it, expect } from 'vitest';
import { findFirstSlot } from '../lib/metis/findFirstSlot';

describe('findFirstSlot Workload Engine Helper', () => {
  const mockNowIso = '2024-10-24T14:30:00-07:00'; // Thursday 2:30 PM PDT

  it('avoids the 12:30-13:30 break and existing blocks, fitting entirely before the break', () => {
    // On Friday Oct 25, block from 10:00 to 10:45 (Stakeholder Update).
    // Task needs 105 minutes.
    // 9:00 to 10:00 is 60m (too small).
    // 10:45 to 12:30 is exactly 105m!
    const blocks = [
      {
        startIso: '2024-10-24T16:00:00-07:00',
        endIso: '2024-10-24T17:45:00-07:00',
      },
      {
        startIso: '2024-10-25T10:00:00-07:00',
        endIso: '2024-10-25T10:45:00-07:00',
      },
    ];

    const slot = findFirstSlot(105, mockNowIso, undefined, undefined, blocks);

    expect(slot).not.toBeNull();
    expect(slot?.startFormatted).toBe('10:45 AM');
    expect(slot?.endFormatted).toBe('12:30 PM');
    expect(slot?.dateFormatted).toBe('Fri, Oct 25');
    expect(slot?.startIso).toBe('2024-10-25T10:45:00-07:00');
    expect(slot?.endIso).toBe('2024-10-25T12:30:00-07:00');
    expect(slot?.summary).toBe('Fri, Oct 25, 10:45 AM-12:30 PM');
  });

  it('handles a slot ending exactly at 12:30 (break start boundary)', () => {
    // 60 min task starting at 11:30 ends exactly at 12:30
    const blocks = [
      {
        startIso: '2024-10-25T09:00:00-07:00',
        endIso: '2024-10-25T11:30:00-07:00',
      },
    ];

    const slot = findFirstSlot(60, '2024-10-25T09:00:00-07:00', undefined, undefined, blocks);

    expect(slot).not.toBeNull();
    expect(slot?.startFormatted).toBe('11:30 AM');
    expect(slot?.endFormatted).toBe('12:30 PM');
  });

  it('skips a day with no gap large enough and looks to the next workday', () => {
    // Completely fill Friday Oct 25: 9:00-12:30 and 13:30-18:00
    const blocks = [
      {
        startIso: '2024-10-25T09:00:00-07:00',
        endIso: '2024-10-25T12:30:00-07:00',
      },
      {
        startIso: '2024-10-25T13:30:00-07:00',
        endIso: '2024-10-25T18:00:00-07:00',
      },
    ];

    const slot = findFirstSlot(60, '2024-10-25T09:00:00-07:00', undefined, undefined, blocks);

    // Skips Saturday Oct 26 & Sunday Oct 27, lands on Monday Oct 28 at 9:00 AM!
    expect(slot).not.toBeNull();
    expect(slot?.dateFormatted).toBe('Mon, Oct 28');
    expect(slot?.startFormatted).toBe('9:00 AM');
    expect(slot?.endFormatted).toBe('10:00 AM');
  });

  it('skips weekends entirely when searching from Friday afternoon', () => {
    // Searching on Friday at 5:30 PM for a 2-hour task (cannot fit before 6:00 PM)
    const slot = findFirstSlot(120, '2024-10-25T17:30:00-07:00');

    expect(slot).not.toBeNull();
    expect(slot?.dateFormatted).toBe('Mon, Oct 28');
    expect(slot?.weekdayName).toBe('Monday');
    expect(slot?.startFormatted).toBe('9:00 AM');
    expect(slot?.endFormatted).toBe('11:00 AM');
  });

  it('on today, rounds up to the next 5-minute mark after current time', () => {
    // Now is 10:12 AM on an open Friday. Next 5-min mark is 10:15 AM.
    const slot = findFirstSlot(30, '2024-10-25T10:12:00-07:00');

    expect(slot).not.toBeNull();
    expect(slot?.startFormatted).toBe('10:15 AM');
    expect(slot?.endFormatted).toBe('10:45 AM');
  });

  it('never splits a slot across the lunch break', () => {
    // A 90m task starting at 12:00 cannot fit before 12:30, so it must start after lunch at 1:30 PM
    const blocks = [
      {
        startIso: '2024-10-28T09:00:00-07:00',
        endIso: '2024-10-28T12:00:00-07:00',
      },
    ];

    const slot = findFirstSlot(90, '2024-10-28T09:00:00-07:00', undefined, undefined, blocks);

    expect(slot).not.toBeNull();
    expect(slot?.startFormatted).toBe('1:30 PM');
    expect(slot?.endFormatted).toBe('3:00 PM');
  });
});

