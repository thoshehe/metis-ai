import { describe, it, expect } from 'vitest';
import {
  calendarDaysBetween,
  addCalendarDays,
  parseCalendarParts,
} from '../lib/metis/calendarDays';
import { dateWhenItFits, evaluateGoalFit } from '../data/newGoal';
import { evaluateGoals } from '../data/goals';
import { goalsFixture } from '../mocks/goals';

describe('Calendar-Day Arithmetic and Date Safety', () => {
  const mockNowIso = '2024-10-24T14:30:00-07:00'; // PDT

  it('proves calendarDaysBetween uses calendar days and is not distorted by Nov 3 2024 clock change (PDT to PST 25h day)', () => {
    // Nov 3, 2024 at 2:00 AM clocks fell back 1 hour in America/Los_Angeles (25 hours in day)
    // Between Oct 24 and Nov 15 (due date of Goal 1):
    // October: 31 - 24 = 7 days
    // November: 15 days
    // Total calendar days = 22 days
    const targetIso = '2024-11-15T17:00:00-08:00'; // PST
    const days = calendarDaysBetween(mockNowIso, targetIso);
    expect(days).toBe(22);

    // Millisecond division across the transition would produce 22.0416 days (22 days * 24h + 1h = 529h / 24)
    const rawEpochDiffDays =
      (new Date(targetIso).getTime() - new Date(mockNowIso).getTime()) / (1000 * 60 * 60 * 24);
    expect(rawEpochDiffDays).not.toBe(22);
    expect(Math.floor(rawEpochDiffDays * 100) / 100).toBe(22.14); // 22 days 2.5 hours
  });

  it('proves "now + 51 days" from Oct 24 lands on Dec 14 and rolls to Mon Dec 16', () => {
    // 51 days needed when effort is 1296m and weekly capacity is 180m (ceil(1296 / 180 * 7) = 51)
    const addition = addCalendarDays(mockNowIso, 51);
    expect(addition.isoDate).toBe('2024-12-14');
    expect(addition.weekday).toBe(6); // Saturday

    // dateWhenItFits rolls Saturday to Monday Dec 16
    const result = dateWhenItFits(mockNowIso, 1296, 180);
    expect(result.isoDate).toBe('2024-12-16');
    expect(result.dateDisplay).toBe('Mon, Dec 16');

    // days added from initial Nov 15 target:
    // Nov 15 to Nov 30 (15 days) + Dec 16 (16 days) = 31 days
    expect(result.daysAddedFromTarget('2024-11-15')).toBe(31);
    expect(result.daysAddedFromTarget('2024-11-15T17:00:00-08:00')).toBe(31);
  });

  it('evaluates evaluateGoalFit accurately across the Nov 3 clock change', () => {
    const evaluation = evaluateGoalFit({
      effortMinutes: 1200,
      calibrationFactor: 1.08,
      freeMinutesPerWeek: 540,
      nowIso: mockNowIso,
      targetIso: '2024-11-15',
    });

    expect(evaluation.daysUntilTarget).toBe(22);
    expect(evaluation.weeksLeft).toBeCloseTo(22 / 7, 5);
    expect(evaluation.availableMinutes).toBe(1697); // round(540 * 22 / 7)
    expect(evaluation.fits).toBe(true);
    expect(evaluation.spareMinutes).toBe(401); // 1697 - 1296
    expect(evaluation.cutoffDisplay).toBe('Nov 15');
  });

  it('evaluates evaluateGoals with exact calendar days across the Nov 3 clock change', () => {
    const derived = evaluateGoals(goalsFixture.goals, mockNowIso, 1200, 0.75);

    // Goal 1: Publish evaluation paper, due Dec 13 (50 calendar days from Oct 24, crossing Nov 3)
    // Oct: 31 - 24 = 7 days. Nov: 30 days. Dec: 13 days. 7 + 30 + 13 = 50 days.
    expect(derived[0].dueDisplay).toBe('Due Dec 13');
    expect(derived[0].weeksLeft).toBeCloseTo(50 / 7, 5);
    expect(derived[0].neededPerWeek).toBeCloseTo(2160 / (50 / 7), 5); // 302.4 min = 5h 02m
    expect(derived[0].verdict).toBe('realistic');

    // Goal 2: Ship Metis v1 beta, due Nov 29 (36 calendar days from Oct 24, crossing Nov 3)
    // Oct: 7 days. Nov: 29 days. 7 + 29 = 36 days.
    expect(derived[1].dueDisplay).toBe('Due Nov 29');
    expect(derived[1].weeksLeft).toBeCloseTo(36 / 7, 5);

    // Goal 3: Learn Rust basics, due Nov 8 (15 calendar days from Oct 24, crossing Nov 3)
    // Oct: 7 days. Nov: 8 days. 7 + 8 = 15 days.
    expect(derived[2].dueDisplay).toBe('Due Nov 8');
    expect(derived[2].weeksLeft).toBeCloseTo(15 / 7, 5);
  });

  it('parseCalendarParts extracts correct calendar parts from plain dates and timezone-offset timestamps', () => {
    const plain = parseCalendarParts('2024-12-16');
    expect(plain).toEqual({ year: 2024, month: 12, day: 16 });

    const pdt = parseCalendarParts('2024-10-24T23:30:00-07:00');
    expect(pdt).toEqual({ year: 2024, month: 10, day: 24 });

    const pst = parseCalendarParts('2024-11-04T01:00:00-08:00');
    expect(pst).toEqual({ year: 2024, month: 11, day: 4 });
  });
});
