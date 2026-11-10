import { describe, it, expect } from 'vitest';
import {
  weekCapacity,
  evaluateTaskThisWeek,
  parseTaskQuestion,
} from '../data/chat';
import { homeFixture } from '../mocks/home';

describe('AI Chat Workload Engine Helpers', () => {
  describe('weekCapacity()', () => {
    it('calculates 112 minutes free capacity for the current week', () => {
      const result = weekCapacity({
        tasks: homeFixture.tasks,
        targets: homeFixture.targets,
        focusDoneSoFar: homeFixture.focusDoneSoFar,
        now: '2024-10-24T14:30:00-07:00',
      });

      // Thursday: 360 target - 252 done - 191 scheduled = -83 <= 0 -> 0
      expect(result.thursdayDailyFree).toBe(0);
      // Friday: 480 working - 45 = 435; 360 daily target - 45 = 315 -> 315
      expect(result.fridayDailyFree).toBe(315);
      expect(result.sumDailyFree).toBe(315);
      // Weekly cap: 1800 - 1452 - 236 = 112
      expect(result.weeklyTargetRemaining).toBe(112);
      // Window free is capped by weekly target remaining: min(315, 112) = 112
      expect(result.freeMinutes).toBe(112);
    });

    it('remains 112 minutes free after Model Review moves from Thursday to Friday', () => {
      // Model Review moved to Friday: Thu scheduled is 86, Fri scheduled is 45 + 105 = 150
      const movedTasks = homeFixture.tasks.map((t) => {
        if (t.id === 'task-483') {
          return {
            ...t,
            startIso: '2024-10-25T10:45:00-07:00',
            endIso: '2024-10-25T12:30:00-07:00',
          };
        }
        return t;
      });

      const result = weekCapacity({
        tasks: movedTasks,
        targets: homeFixture.targets,
        focusDoneSoFar: homeFixture.focusDoneSoFar,
        now: '2024-10-24T14:30:00-07:00',
      });

      // Thursday focus remaining: 360 - 252 - 86 = 22
      expect(result.thursdayDailyFree).toBe(22);
      // Friday focus remaining: 360 - 150 = 210
      expect(result.fridayDailyFree).toBe(210);
      expect(result.sumDailyFree).toBe(232);
      // Total week scheduled remaining: 86 + 150 = 236
      // Weekly target remaining: 1800 - 1452 - 236 = 112
      expect(result.weeklyTargetRemaining).toBe(112);
      // Window free is still capped by weekly target remaining: min(232, 112) = 112
      expect(result.freeMinutes).toBe(112);
    });
  });

  describe('evaluateTaskThisWeek()', () => {
    it('evaluates 3-hour task at 1.08 drift against 112m capacity: shortfall by 82m, reduceTo 94m (leaving 10m margin)', () => {
      const res = evaluateTaskThisWeek({
        taskMinutes: 180,
        factor: 1.08,
        capacity: 112,
        margin: 10,
      });

      expect(res.unadjustedMinutes).toBe(180);
      expect(res.adjustedMinutes).toBe(194); // round(180 * 1.08) = 194 (3h 14m)
      expect(res.fits).toBe(false);
      expect(res.shortMinutes).toBe(82); // 194 - 112 = 82 (1h 22m)
      expect(res.spareMinutes).toBe(0);
      expect(res.reduceToMinutes).toBe(94); // floor((112 - 10) / 1.08) = 94 (1h 34m)
    });

    it('evaluates 3-hour task at 1.00 (drift off) against 112m capacity: shortfall by 68m, reduceTo 102m (leaving 10m margin)', () => {
      const res = evaluateTaskThisWeek({
        taskMinutes: 180,
        factor: 1.0,
        capacity: 112,
        margin: 10,
      });

      expect(res.unadjustedMinutes).toBe(180);
      expect(res.adjustedMinutes).toBe(180);
      expect(res.fits).toBe(false);
      expect(res.shortMinutes).toBe(68); // 180 - 112 = 68 (1h 08m)
      expect(res.reduceToMinutes).toBe(102); // floor((112 - 10) / 1.0) = 102 (1h 42m)
    });

    it('evaluates reduced 94m task at 1.08 drift: fits with 10m spare margin', () => {
      const res = evaluateTaskThisWeek({
        taskMinutes: 94,
        factor: 1.08,
        capacity: 112,
      });

      expect(res.unadjustedMinutes).toBe(94);
      expect(res.adjustedMinutes).toBe(102); // round(94 * 1.08) = 102 (1h 42m)
      expect(res.fits).toBe(true);
      expect(res.shortMinutes).toBe(0);
      expect(res.spareMinutes).toBe(10); // 112 - 102 = 10m
    });

    it('evaluates 60m task at 1.08 drift: fits with 47m spare', () => {
      const res = evaluateTaskThisWeek({
        taskMinutes: 60,
        factor: 1.08,
        capacity: 112,
      });

      expect(res.adjustedMinutes).toBe(65); // round(60 * 1.08) = 65
      expect(res.fits).toBe(true);
      expect(res.spareMinutes).toBe(47); // 112 - 65 = 47
    });
  });

  describe('parseTaskQuestion()', () => {
    it('parses "Can I fit a new 3-hour task this week?"', () => {
      expect(parseTaskQuestion('Can I fit a new 3-hour task this week?')).toEqual({
        durationMinutes: 180,
      });
    });

    it('parses "Can I fit a 2-hour task this week?"', () => {
      expect(parseTaskQuestion('Can I fit a 2-hour task this week?')).toEqual({
        durationMinutes: 120,
      });
    });

    it('parses "fit a 90m task"', () => {
      expect(parseTaskQuestion('fit a 90m task')).toEqual({
        durationMinutes: 90,
      });
    });

    it('parses "Can I fit a 1h 30m task?"', () => {
      expect(parseTaskQuestion('Can I fit a 1h 30m task?')).toEqual({
        durationMinutes: 90,
      });
    });

    it('parses "fit a 45 min task"', () => {
      expect(parseTaskQuestion('fit a 45 min task')).toEqual({
        durationMinutes: 45,
      });
    });

    it('returns null for unrecognized generic queries', () => {
      expect(parseTaskQuestion('Hello, what can you do?')).toBeNull();
      expect(parseTaskQuestion('Show me my tasks')).toBeNull();
    });
  });
});

