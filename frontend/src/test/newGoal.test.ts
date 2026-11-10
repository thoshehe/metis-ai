import { describe, it, expect } from 'vitest';
import {
  evaluateGoalFit,
  dateWhenItFits,
  maxEffortThatFits,
  splitTasks,
} from '../data/newGoal';
import { newGoalFixture } from '../mocks/newGoal';

describe('New Goal Workload Engine Helpers', () => {
  const nowIso = '2024-10-24T14:30:00-07:00';
  const targetIso = '2024-11-15'; // Fri Nov 15 2024 -> 22 calendar days
  const factor = 1.08;

  describe('evaluateGoalFit', () => {
    it('correctly evaluates fits scenario matching user prompt numbers', () => {
      // Effort 1200m (20h), factor 1.08 -> adjusted 1296m (21h 36m)
      // Days 22 -> weeksLeft 22/7
      // Free minutes 540m/wk -> available 1697m (28h 17m)
      // Spare: 1697 - 1296 = 401m (6h 41m)
      const res = evaluateGoalFit({
        effortMinutes: 1200,
        calibrationFactor: factor,
        freeMinutesPerWeek: 540,
        nowIso,
        targetIso,
      });

      expect(res.adjustedMinutes).toBe(1296);
      expect(res.adjustedFormatted).toBe('21h 36m');
      expect(res.availableMinutes).toBe(1697);
      expect(res.availableFormatted).toBe('28h 17m');
      expect(res.fits).toBe(true);
      expect(res.shortMinutes).toBe(0);
      expect(res.spareMinutes).toBe(401);
      expect(res.spareFormatted).toBe('6h 41m');
      expect(res.cutoffDisplay).toBe('Nov 15');
    });

    it('correctly evaluates shortfall scenario matching user prompt numbers', () => {
      // Effort 1200m, free minutes 180m/wk -> available 566m (9h 26m)
      // Short by: 1296 - 566 = 730m (12h 10m)
      const res = evaluateGoalFit({
        effortMinutes: 1200,
        calibrationFactor: factor,
        freeMinutesPerWeek: 180,
        nowIso,
        targetIso,
      });

      expect(res.adjustedMinutes).toBe(1296);
      expect(res.adjustedFormatted).toBe('21h 36m');
      expect(res.availableMinutes).toBe(566);
      expect(res.availableFormatted).toBe('9h 26m');
      expect(res.fits).toBe(false);
      expect(res.shortMinutes).toBe(730);
      expect(res.shortFormatted).toBe('12h 10m');
      expect(res.spareMinutes).toBe(0);
    });

    it('handles exact fit boundary where adjusted === available', () => {
      // 7 days away (1 week). Free 1000m/wk -> available 1000m. Effort 1000m, factor 1.0 -> adjusted 1000m
      const res = evaluateGoalFit({
        effortMinutes: 1000,
        calibrationFactor: 1.0,
        freeMinutesPerWeek: 1000,
        nowIso,
        targetIso: '2024-10-31',
      });

      expect(res.fits).toBe(true);
      expect(res.shortMinutes).toBe(0);
      expect(res.spareMinutes).toBe(0);
    });

    it('handles one minute short boundary where adjusted === available + 1', () => {
      // 7 days away (1 week). Free 1000m/wk -> available 1000m. Effort 1001m, factor 1.0 -> adjusted 1001m
      const res = evaluateGoalFit({
        effortMinutes: 1001,
        calibrationFactor: 1.0,
        freeMinutesPerWeek: 1000,
        nowIso,
        targetIso: '2024-10-31',
      });

      expect(res.fits).toBe(false);
      expect(res.shortMinutes).toBe(1);
      expect(res.shortFormatted).toBe('1m');
      expect(res.spareMinutes).toBe(0);
    });
  });

  describe('dateWhenItFits', () => {
    it('rounds to first weekday on or after: advances Saturday to Monday', () => {
      // For adjusted 1296m, free 180m/wk:
      // (1296 / 180) * 7 = 50.4 -> ceil = 51 days
      // Oct 24 + 51 days = Saturday Dec 14 -> advances 2 days to Monday Dec 16
      const fit = dateWhenItFits(nowIso, 1296, 180);
      expect(fit.isoDate).toBe('2024-12-16');
      expect(fit.dateDisplay).toContain('Mon, Dec 16');
      expect(fit.daysAddedFromTarget('2024-11-15')).toBe(31);
    });

    it('advances Sunday to Monday when needed date lands on a weekend', () => {
      // Oct 24 (Thu) + 3 days = Oct 27 (Sunday) -> advances 1 day to Oct 28 (Monday)
      // We simulate 3 days needed with adjusted = 3, free = 7 (ceil(3/7 * 7) = 3)
      const fit = dateWhenItFits(nowIso, 3, 7);
      const date = new Date(fit.isoDate);
      expect(date.getDay()).toBe(1); // Monday
    });

    it('stays on the calculated date when it lands on a weekday', () => {
      // Oct 24 (Thu) + 5 days = Oct 29 (Tuesday)
      // adjusted = 5, free = 7 -> ceil(5/7 * 7) = 5 days -> Oct 29 (Tuesday)
      const fit = dateWhenItFits(nowIso, 5, 7);
      expect(fit.isoDate).toBe('2024-10-29');
      expect(fit.dateDisplay).toContain('Tue, Oct 29');
    });
  });

  describe('maxEffortThatFits', () => {
    it('calculates floor((available - margin) / factor) leaving 10m margin (8h 34m)', () => {
      // Available 566m, factor 1.08, margin 10m -> floor((566 - 10) / 1.08) = 514m = 8h 34m
      const maxEffort = maxEffortThatFits(566, 1.08, 10);
      expect(maxEffort).toBe(514);
      expect(Math.floor(maxEffort / 60)).toBe(8);
      expect(maxEffort % 60).toBe(34);
    });

    it('handles zero or negative inputs gracefully', () => {
      expect(maxEffortThatFits(0, 1.08)).toBe(0);
      expect(maxEffortThatFits(500, 0)).toBe(0);
    });
  });

  describe('splitTasks', () => {
    it('splits adjusted effort (1296m) into 4 tasks summing exactly to adjusted', () => {
      const tasks = splitTasks(1296, newGoalFixture.taskSplitTemplates);

      expect(tasks).toHaveLength(4);
      expect(tasks[0].title).toBe('Outline and structure');
      expect(tasks[0].durationMinutes).toBe(324); // 25% of 1296 = 324m (5h 24m)
      expect(tasks[0].durationFormatted).toBe('5h 24m');

      expect(tasks[1].title).toBe('Draft the talk');
      expect(tasks[1].durationMinutes).toBe(454); // 35% of 1296 = 453.6 -> 454m (7h 34m)
      expect(tasks[1].durationFormatted).toBe('7h 34m');

      expect(tasks[2].title).toBe('Rehearse');
      expect(tasks[2].durationMinutes).toBe(324); // 25% of 1296 = 324m (5h 24m)
      expect(tasks[2].durationFormatted).toBe('5h 24m');

      expect(tasks[3].title).toBe('Review and polish');
      expect(tasks[3].durationMinutes).toBe(194); // 15% of 1296 = 194.4 -> 194m (3h 14m)
      expect(tasks[3].durationFormatted).toBe('3h 14m');

      const total = tasks.reduce((sum, t) => sum + t.durationMinutes, 0);
      expect(total).toBe(1296);
    });

    it('guarantees sum equals adjusted for odd/prime minute values', () => {
      const oddValues = [777, 501, 1003, 333, 99];
      for (const val of oddValues) {
        const tasks = splitTasks(val, newGoalFixture.taskSplitTemplates);
        const sum = tasks.reduce((s, t) => s + t.durationMinutes, 0);
        expect(sum).toBe(val);
      }
    });

    it('handles 0 minutes gracefully', () => {
      const tasks = splitTasks(0, newGoalFixture.taskSplitTemplates);
      expect(tasks).toHaveLength(4);
      expect(tasks.every((t) => t.durationMinutes === 0)).toBe(true);
    });
  });
});

