import { describe, it, expect } from 'vitest';
import {
  validateSettings,
  timeStringToMinutes,
  minutesToTimeString,
  formatTimeOptionLabel,
  deriveCapacityWarning,
} from '../data/settings';
import { createInitialState, SettingsState } from '../data/store';

describe('Settings data helpers & validation', () => {
  const defaultSettings: SettingsState = createInitialState().settings;

  describe('time conversion helpers', () => {
    it('converts time strings to minutes and back', () => {
      expect(timeStringToMinutes('09:00')).toBe(540);
      expect(timeStringToMinutes('18:00')).toBe(1080);
      expect(timeStringToMinutes('12:30')).toBe(750);
      expect(timeStringToMinutes('13:30')).toBe(810);

      expect(minutesToTimeString(540)).toBe('09:00');
      expect(minutesToTimeString(1080)).toBe('18:00');
      expect(minutesToTimeString(750)).toBe('12:30');
    });

    it('formats time string to 12-hour AM/PM label', () => {
      expect(formatTimeOptionLabel('09:00')).toBe('9:00 AM');
      expect(formatTimeOptionLabel('12:30')).toBe('12:30 PM');
      expect(formatTimeOptionLabel('18:00')).toBe('6:00 PM');
      expect(formatTimeOptionLabel('00:00')).toBe('12:00 AM');
      expect(formatTimeOptionLabel('22:30')).toBe('10:30 PM');
    });
  });

  describe('validateSettings', () => {
    it('validates default settings as valid', () => {
      const result = validateSettings(defaultSettings);
      expect(result.isValid).toBe(true);
      expect(result.workHours).toBeUndefined();
      expect(result.breakHours).toBeUndefined();
      expect(result.dailyTarget).toBeUndefined();
      expect(result.workDays).toBeUndefined();
    });

    it('enforces end time after start time for working hours', () => {
      const invalid: SettingsState = {
        ...defaultSettings,
        workingHours: { start: '18:00', end: '09:00' },
      };
      const result = validateSettings(invalid);
      expect(result.isValid).toBe(false);
      expect(result.workHours).toBe('End time must be after start time.');
    });

    it('enforces end time strictly greater than start time for working hours', () => {
      const invalid: SettingsState = {
        ...defaultSettings,
        workingHours: { start: '09:00', end: '09:00' },
      };
      const result = validateSettings(invalid);
      expect(result.isValid).toBe(false);
      expect(result.workHours).toBe('End time must be after start time.');
    });

    it('enforces break inside working hours', () => {
      // Break starts before working hours
      const breakBefore: SettingsState = {
        ...defaultSettings,
        breakHours: { start: '08:00', end: '09:30' },
      };
      const res1 = validateSettings(breakBefore);
      expect(res1.isValid).toBe(false);
      expect(res1.breakHours).toBe('Break must fall within working hours.');

      // Break ends after working hours
      const breakAfter: SettingsState = {
        ...defaultSettings,
        breakHours: { start: '17:30', end: '19:00' },
      };
      const res2 = validateSettings(breakAfter);
      expect(res2.isValid).toBe(false);
      expect(res2.breakHours).toBe('Break must fall within working hours.');
    });

    it('enforces break end after break start', () => {
      const invalidBreak: SettingsState = {
        ...defaultSettings,
        breakHours: { start: '13:30', end: '12:30' },
      };
      const result = validateSettings(invalidBreak);
      expect(result.isValid).toBe(false);
      expect(result.breakHours).toBe('Break end time must be after start time.');
    });

    it('enforces daily target <= working time minus break', () => {
      // Working: 9:00 to 14:00 (5 hours = 300 min), Break: 12:30 to 13:30 (1 hour = 60 min)
      // Available working time = 240 min (4h).
      // Daily target: 360 min (6h) -> exceeds 240 min available!
      const invalidTarget: SettingsState = {
        ...defaultSettings,
        workingHours: { start: '09:00', end: '14:00' },
        breakHours: { start: '12:30', end: '13:30' },
        dailyFocusMinutes: 360,
      };
      const result = validateSettings(invalidTarget);
      expect(result.isValid).toBe(false);
      expect(result.dailyTarget).toBe('Daily focus target cannot exceed working time minus break.');
    });

    it('enforces at least one work day', () => {
      const noDays: SettingsState = {
        ...defaultSettings,
        workDays: [],
      };
      const result = validateSettings(noDays);
      expect(result.isValid).toBe(false);
      expect(result.workDays).toBe('Select at least one work day.');
    });
  });

  describe('deriveCapacityWarning', () => {
    it('returns null when daily focus target is at or below 75% of available working time', () => {
      // 8h available working time, 75% = 6h = 360 min.
      expect(deriveCapacityWarning(defaultSettings)).toBeNull(); // 360 min

      const lowTarget: SettingsState = {
        ...defaultSettings,
        dailyFocusMinutes: 300, // 5h
      };
      expect(deriveCapacityWarning(lowTarget)).toBeNull();
    });

    it('returns warning string when daily target exceeds 75% of available working time', () => {
      // 8h available working time, 75% = 6h. Target: 390 min (6h 30m)
      const highTarget: SettingsState = {
        ...defaultSettings,
        dailyFocusMinutes: 390,
      };
      expect(deriveCapacityWarning(highTarget)).toBe(
        'Targets above 6h leave little slack for buffers.'
      );
    });
  });
});
