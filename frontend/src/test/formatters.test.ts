import { describe, it, expect } from 'vitest';
import {
  formatMinutesToHoursMinutes,
  formatDurationOption,
  formatPercentage,
  formatIsoTime,
  formatIsoDate,
  deriveSuggestionCopy,
} from '../lib/metis/formatters';

describe('formatters', () => {
  describe('formatMinutesToHoursMinutes', () => {
    it('formats pure minutes below 60', () => {
      expect(formatMinutesToHoursMinutes(45)).toBe('45m');
      expect(formatMinutesToHoursMinutes(30)).toBe('30m');
      expect(formatMinutesToHoursMinutes(12)).toBe('12m');
    });

    it('formats pure hours without remaining minutes', () => {
      expect(formatMinutesToHoursMinutes(60)).toBe('1h');
      expect(formatMinutesToHoursMinutes(120)).toBe('2h');
      expect(formatMinutesToHoursMinutes(360)).toBe('6h');
    });

    it('formats hours and minutes accurately', () => {
      expect(formatMinutesToHoursMinutes(282)).toBe('4h 42m');
      expect(formatMinutesToHoursMinutes(90)).toBe('1h 30m');
      expect(formatMinutesToHoursMinutes(86)).toBe('1h 26m');
    });

    it('handles 0, negative, and invalid values gracefully', () => {
      expect(formatMinutesToHoursMinutes(0)).toBe('0m');
      expect(formatMinutesToHoursMinutes(-15)).toBe('0m');
      expect(formatMinutesToHoursMinutes(NaN)).toBe('0m');
    });
  });

  describe('formatDurationOption', () => {
    it('strictly maps options from DESIGN.md Section 1 line 26', () => {
      expect(formatDurationOption(30)).toBe('30m');
      expect(formatDurationOption(60)).toBe('1h');
      expect(formatDurationOption(90)).toBe('90m'); // Replaces 1h 30m
      expect(formatDurationOption(120)).toBe('2h');
    });

    it('falls back to standard hours/minutes for custom durations', () => {
      expect(formatDurationOption(150)).toBe('2h 30m');
      expect(formatDurationOption(45)).toBe('45m');
    });
  });

  describe('formatPercentage', () => {
    it('calculates and rounds percentages', () => {
      expect(formatPercentage(68, 100)).toBe('68%');
      expect(formatPercentage(1, 3)).toBe('33%');
      expect(formatPercentage(2, 3)).toBe('67%');
    });

    it('clamps values between 0% and 100%', () => {
      expect(formatPercentage(-10, 100)).toBe('0%');
      expect(formatPercentage(150, 100)).toBe('100%');
      expect(formatPercentage(0, 0)).toBe('0%');
    });
  });

  describe('formatIsoTime', () => {
    it('formats ISO timestamp into 12-hour format with PM/AM', () => {
      // 2024-10-24T15:56:00Z in UTC is 3:56 PM
      const formatted = formatIsoTime('2024-10-24T15:56:00Z', 'UTC');
      expect(formatted).toBe('3:56 PM');
    });

    it('handles invalid timestamps gracefully', () => {
      expect(formatIsoTime('invalid-date')).toBe('');
    });
  });

  describe('formatIsoDate', () => {
    it('formats ISO timestamp into short weekday and date', () => {
      const formatted = formatIsoDate('2024-10-24T14:30:00Z', 'UTC');
      expect(formatted).toBe('Thu, Oct 24');
    });

    it('handles invalid timestamps gracefully', () => {
      expect(formatIsoDate('invalid-date')).toBe('');
    });
  });

  describe('deriveSuggestionCopy', () => {
    it('derives copy when tomorrow stays under daily target', () => {
      // Today projected 338m (5h 38m), tomorrow projected 150m (2h 30m) <= 360m target
      const copy = deriveSuggestionCopy(338, 150, 360);
      expect(copy).toBe('Brings today to 5h 38m, and tomorrow stays under target.');
    });

    it('derives copy when tomorrow exactly hits daily target', () => {
      // Tomorrow projected 360m <= 360m target
      const copy = deriveSuggestionCopy(338, 360, 360);
      expect(copy).toBe('Brings today to 5h 38m, and tomorrow stays under target.');
    });

    it('derives copy with dynamic overage when tomorrow runs over daily target', () => {
      // Tomorrow projected 390m (6h 30m) > 360m target -> 30m over
      const copy = deriveSuggestionCopy(338, 390, 360);
      expect(copy).toBe('Brings today to 5h 38m, but tomorrow would run 30m over.');
    });

    it('derives copy with multi-hour overage when tomorrow runs significantly over target', () => {
      // Tomorrow projected 450m (7h 30m) > 360m target -> 1h 30m over
      const copy = deriveSuggestionCopy(338, 450, 360);
      expect(copy).toBe('Brings today to 5h 38m, but tomorrow would run 1h 30m over.');
    });
  });
});

