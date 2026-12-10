import { useState, useCallback, useMemo, useEffect, useRef } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { api } from '../lib/api';
import { useSearchParams } from 'react-router-dom';
import {
  usePlanStore,
  DayOfWeek,
  AutonomyMode,
  SettingsState,
} from './store';
import { formatMinutesToHoursMinutes } from '../lib/metis/formatters';

export const DAYS_OF_WEEK: Array<{ key: DayOfWeek; letter: string; label: string }> = [
  { key: 'mon', letter: 'M', label: 'Monday' },
  { key: 'tue', letter: 'T', label: 'Tuesday' },
  { key: 'wed', letter: 'W', label: 'Wednesday' },
  { key: 'thu', letter: 'T', label: 'Thursday' },
  { key: 'fri', letter: 'F', label: 'Friday' },
  { key: 'sat', letter: 'S', label: 'Saturday' },
  { key: 'sun', letter: 'S', label: 'Sunday' },
];

export interface SettingsValidationErrors {
  workHours?: string;
  breakHours?: string;
  dailyTarget?: string;
  workDays?: string;
  isValid: boolean;
}

/**
 * Converts "HH:MM" (24-hour string) to minutes from midnight.
 */
export function timeStringToMinutes(timeStr: string): number {
  const [hStr, mStr] = timeStr.split(':');
  const h = parseInt(hStr, 10);
  const m = parseInt(mStr, 10);
  if (Number.isNaN(h) || Number.isNaN(m)) return 0;
  return h * 60 + m;
}

/**
 * Converts minutes from midnight to "HH:MM" 24-hour string.
 */
export function minutesToTimeString(minutes: number): string {
  const norm = ((minutes % 1440) + 1440) % 1440;
  const h = Math.floor(norm / 60);
  const m = norm % 60;
  return `${h.toString().padStart(2, '0')}:${m.toString().padStart(2, '0')}`;
}

/**
 * Formats a 24-hour "HH:MM" string to a human-readable 12-hour AM/PM label.
 * E.g. "09:00" -> "9:00 AM", "18:00" -> "6:00 PM", "12:30" -> "12:30 PM".
 */
export function formatTimeOptionLabel(timeStr: string): string {
  const mins = timeStringToMinutes(timeStr);
  const h24 = Math.floor(mins / 60);
  const m = mins % 60;
  const period = h24 >= 12 ? 'PM' : 'AM';
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  const mStr = m.toString().padStart(2, '0');
  return `${h12}:${mStr} ${period}`;
}

/**
 * Generates half-hour step options between startMin and endMin.
 */
export function generateTimeOptions(startMin: number = 360, endMin: number = 1320): Array<{ value: string; label: string }> {
  const options: Array<{ value: string; label: string }> = [];
  for (let mins = startMin; mins <= endMin; mins += 30) {
    const value = minutesToTimeString(mins);
    const label = formatTimeOptionLabel(value);
    options.push({ value, label });
  }
  return options;
}

export const BUFFER_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 0, label: 'None' },
  { value: 5, label: '5 minutes' },
  { value: 10, label: '10 minutes (default)' },
  { value: 15, label: '15 minutes' },
];

export const DAILY_FOCUS_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 240, label: '4h' },
  { value: 270, label: '4h 30m' },
  { value: 300, label: '5h' },
  { value: 330, label: '5h 30m' },
  { value: 360, label: '6h (default)' },
  { value: 390, label: '6h 30m' },
  { value: 420, label: '7h' },
  { value: 450, label: '7h 30m' },
  { value: 480, label: '8h' },
];

/**
 * Pure validation helper for settings state.
 * Rules:
 * - End time after start time
 * - Break inside working hours
 * - Daily focus target <= working time minus break
 * - At least one work day
 */
export function validateSettings(settings: SettingsState): SettingsValidationErrors {
  const errors: SettingsValidationErrors = {
    isValid: true,
  };

  // 1. Work days: at least one work day
  if (!settings.workDays || settings.workDays.length === 0) {
    errors.workDays = 'Select at least one work day.';
    errors.isValid = false;
  }

  // 2. Working hours: end after start
  const workStartMin = timeStringToMinutes(settings.workingHours.start);
  const workEndMin = timeStringToMinutes(settings.workingHours.end);
  if (workEndMin <= workStartMin) {
    errors.workHours = 'End time must be after start time.';
    errors.isValid = false;
  }

  // 3. Break: inside working hours
  const breakStartMin = timeStringToMinutes(settings.breakHours.start);
  const breakEndMin = timeStringToMinutes(settings.breakHours.end);
  if (breakEndMin <= breakStartMin) {
    errors.breakHours = 'Break end time must be after start time.';
    errors.isValid = false;
  } else if (
    workEndMin > workStartMin &&
    (breakStartMin < workStartMin || breakEndMin > workEndMin)
  ) {
    errors.breakHours = 'Break must fall within working hours.';
    errors.isValid = false;
  }

  // 4. Daily focus target <= working time minus break
  if (workEndMin > workStartMin && breakEndMin > breakStartMin) {
    const workingDuration = workEndMin - workStartMin;
    const breakDuration = breakEndMin - breakStartMin;
    const availableWorkingMinutes = Math.max(0, workingDuration - breakDuration);

    if (settings.dailyFocusMinutes > availableWorkingMinutes) {
      errors.dailyTarget = 'Daily focus target cannot exceed working time minus break.';
      errors.isValid = false;
    }
  }

  return errors;
}

export const DEFAULT_CAPACITY_WARNING_RATIO = 0.75;

/**
 * Pure helper deriving non-blocking capacity warning when daily target exceeds 75%
 * of available working time (working hours minus break).
 * Output example: "Targets above 6h leave little slack for buffers."
 */
export function deriveCapacityWarning(
  settings: SettingsState,
  capacityWarningRatio: number = DEFAULT_CAPACITY_WARNING_RATIO
): string | null {
  const workStartMin = timeStringToMinutes(settings.workingHours.start);
  const workEndMin = timeStringToMinutes(settings.workingHours.end);
  const breakStartMin = timeStringToMinutes(settings.breakHours.start);
  const breakEndMin = timeStringToMinutes(settings.breakHours.end);

  if (workEndMin <= workStartMin || breakEndMin <= breakStartMin) return null;

  const workingDuration = workEndMin - workStartMin;
  const breakDuration = breakEndMin - breakStartMin;
  const availableWorkingMinutes = Math.max(0, workingDuration - breakDuration);

  const thresholdMinutes = Math.round(availableWorkingMinutes * capacityWarningRatio);
  if (settings.dailyFocusMinutes > thresholdMinutes) {
    const thresholdDisplay = formatMinutesToHoursMinutes(thresholdMinutes);
    return `Targets above ${thresholdDisplay} leave little slack for buffers.`;
  }
  return null;
}

export type SettingsStatus = 'loading' | 'error' | 'success';

export interface UseSettingsReturn {
  status: SettingsStatus;
  settings: SettingsState;
  errors: SettingsValidationErrors;
  capacityWarning: string | null;
  isSavedVisible: boolean;
  activeTab: 'planning' | 'scheduling';
  setActiveTab: (tab: 'planning' | 'scheduling') => void;
  // Actions
  onSetAutonomyMode: (mode: AutonomyMode) => void;
  onToggleWorkDay: (day: DayOfWeek) => void;
  onSetWorkStart: (start: string) => void;
  onSetWorkEnd: (end: string) => void;
  onSetBreakStart: (start: string) => void;
  onSetBreakEnd: (end: string) => void;
  onSetBufferMinutes: (buffer: number) => void;
  onSetDailyFocusMinutes: (minutes: number) => void;
  onSetGoogleCalendarConnected: (connected: boolean) => void;
  // Derived
  derivedWeeklyMinutes: number;
  derivedWeeklyDisplay: string;
}

export function usePreviewSettings(): UseSettingsReturn {
  const [storeState, actions] = usePlanStore();
  const [searchParams] = useSearchParams();
  const stateOverride = searchParams.get('state');

  const [activeTab, setActiveTab] = useState<'planning' | 'scheduling'>('planning');
  const [isSavedVisible, setIsSavedVisible] = useState(false);
  const isFirstRender = useRef(true);

  const status: SettingsStatus = useMemo(() => {
    if (stateOverride === 'loading') return 'loading';
    if (stateOverride === 'error') return 'error';
    return 'success';
  }, [stateOverride]);

  const settings = storeState.settings;
  const errors = useMemo(() => validateSettings(settings), [settings]);

  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    if (errors.isValid) {
      setIsSavedVisible(true);
      const timer = setTimeout(() => {
        setIsSavedVisible(false);
      }, 2000);
      return () => clearTimeout(timer);
    } else {
      setIsSavedVisible(false);
    }
  }, [settings, errors.isValid]);

  // Actions
  const onSetAutonomyMode = useCallback(
    (mode: AutonomyMode) => {
      // PLACEHOLDER: Auto-schedule behaves like Suggest only until the workload engine is connected
      actions.setAutonomyMode(mode);
    },
    [actions]
  );

  const onToggleWorkDay = useCallback(
    (day: DayOfWeek) => {
      const current = settings.workDays;
      const next = current.includes(day)
        ? current.filter((d) => d !== day)
        : [...current, day];
      actions.setWorkDays(next);
    },
    [settings.workDays, actions]
  );

  const onSetWorkStart = useCallback(
    (start: string) => {
      // PLACEHOLDER: Working hours persist until the workload engine is connected
      actions.setWorkingHours({ ...settings.workingHours, start });
    },
    [settings.workingHours, actions]
  );

  const onSetWorkEnd = useCallback(
    (end: string) => {
      // PLACEHOLDER: Working hours persist until the workload engine is connected
      actions.setWorkingHours({ ...settings.workingHours, end });
    },
    [settings.workingHours, actions]
  );

  const onSetBreakStart = useCallback(
    (start: string) => {
      // PLACEHOLDER: Break hours persist until the workload engine is connected
      actions.setBreakHours({ ...settings.breakHours, start });
    },
    [settings.breakHours, actions]
  );

  const onSetBreakEnd = useCallback(
    (end: string) => {
      // PLACEHOLDER: Break hours persist until the workload engine is connected
      actions.setBreakHours({ ...settings.breakHours, end });
    },
    [settings.breakHours, actions]
  );

  const onSetBufferMinutes = useCallback(
    (buffer: number) => {
      // PLACEHOLDER: Buffer minutes persist until the workload engine is connected
      actions.setBufferMinutes(buffer);
    },
    [actions]
  );

  const onSetDailyFocusMinutes = useCallback(
    (minutes: number) => {
      actions.setDailyFocusMinutes(minutes);
    },
    [actions]
  );

  const onSetGoogleCalendarConnected = useCallback(
    (connected: boolean) => {
      actions.setGoogleCalendarConnected(connected);
    },
    [actions]
  );

  // Derived weekly target
  const derivedWeeklyMinutes = settings.dailyFocusMinutes * settings.workDays.length;
  const derivedWeeklyDisplay = `${formatMinutesToHoursMinutes(derivedWeeklyMinutes)} (${settings.workDays.length} days)`;

  const capacityWarning = useMemo(() => deriveCapacityWarning(settings), [settings]);

  return {
    status,
    settings,
    errors,
    capacityWarning,
    isSavedVisible,
    activeTab,
    setActiveTab,
    onSetAutonomyMode,
    onToggleWorkDay,
    onSetWorkStart,
    onSetWorkEnd,
    onSetBreakStart,
    onSetBreakEnd,
    onSetBufferMinutes,
    onSetDailyFocusMinutes,
    onSetGoogleCalendarConnected,
    derivedWeeklyMinutes,
    derivedWeeklyDisplay,
  };
}

const preferencesPath = '/users/me/preferences';
const preferencesSchema = z.object({
  userId: z.string(),
  workDays: z.string(),
  workHoursStart: z.string(),
  workHoursEnd: z.string(),
  autonomyLevel: z.enum(['MANUAL', 'SUGGEST_ONLY', 'AUTO_SCHEDULE']),
});

type Preferences = z.infer<typeof preferencesSchema>;
type WorkSchedule = Pick<Preferences, 'workDays' | 'workHoursStart' | 'workHoursEnd'>;
type Draft = Partial<WorkSchedule>;
const workFields = ['workDays', 'workHoursStart', 'workHoursEnd'] as const;
const clockTime = /^([01]\d|2[0-3]):[0-5]\d$/;

function ownedPreferences(value: unknown, userId: string) {
  const preferences = preferencesSchema.parse(value);
  if (preferences.userId !== userId) throw new Error('Preferences belong to another account.');
  return preferences;
}

function workErrors(schedule: WorkSchedule): SettingsValidationErrors {
  const days = schedule.workDays.split(',');
  let workDays: string | undefined;
  if (!schedule.workDays) workDays = 'Select at least one work day.';
  else if (days.some(day => !/^[1-7]$/.test(day)) || new Set(days).size !== days.length) {
    workDays = 'Choose work days to correct the saved weekday list.';
  }
  let workHours: string | undefined;
  if (!clockTime.test(schedule.workHoursStart) || !clockTime.test(schedule.workHoursEnd)) {
    workHours = 'Choose valid start and end times.';
  } else if (schedule.workHoursStart >= schedule.workHoursEnd) {
    workHours = 'End time must be after start time.';
  }
  return { workDays, workHours, isValid: !workDays && !workHours };
}

export function useAccountSettings(userId: string) {
  const client = useQueryClient();
  const key = ['users', 'preferences', userId] as const;
  const query = useQuery({
    queryKey: key,
    queryFn: async () => ownedPreferences(await api.get(preferencesPath), userId),
    retry: false,
  });
  const [draft, setDraft] = useState<Draft>({});
  const latest = useRef<Draft>(draft);
  const revision = useRef(0);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const isCurrentAccount = () => client.getQueryData<{ id: string } | null>(['auth', 'me'])?.id === userId;

  // QueryClient serializes writes for this account, including across page remounts.
  const save = useMutation({
    scope: { id: 'settings:' + userId },
    retry: false,
    mutationFn: async ({ edits, version }: { edits: Draft; version: number }) => {
      if (version !== revision.current || !isCurrentAccount()) return;
      const confirmed = client.getQueryData<Preferences>(key);
      if (!confirmed || !workErrors({ ...confirmed, ...edits }).isValid) {
        throw new Error('Review your work schedule.');
      }
      const patch: Draft = {};
      for (const field of workFields) {
        if (edits[field] !== undefined && edits[field] !== confirmed[field]) patch[field] = edits[field];
      }
      if (!Object.keys(patch).length) return;
      const response = await api.request(preferencesPath, {
        method: 'PUT',
        body: JSON.stringify(patch),
        // The shared client also reads headers on its automatic 401 retry.
        get headers() {
          if (!isCurrentAccount()) throw new Error('Account changed during save.');
          return {};
        },
      });
      const updated = ownedPreferences(response, userId);
      if (workFields.some(field => patch[field] !== undefined && updated[field] !== patch[field])) {
        throw new Error('The server did not confirm the work schedule.');
      }
      await client.cancelQueries({ queryKey: key, exact: true });
      client.setQueryData(key, updated);
      if (isCurrentAccount()) {
        void client.invalidateQueries({ queryKey: ['users', 'preferences'], exact: true });
        void client.invalidateQueries({ queryKey: ['auth', 'me'], exact: true });
      }
    },
    onSuccess: (_, { version }) => {
      if (version !== revision.current || !isCurrentAccount()) return;
      latest.current = {};
      setDraft({});
      setSaveState('saved');
    },
    onError: (_, { version }) => {
      if (version === revision.current && isCurrentAccount()) setSaveState('error');
    },
  });

  function edit(changes: Draft) {
    if (!query.data || !isCurrentAccount()) return;
    const edits = { ...latest.current, ...changes };
    const version = ++revision.current;
    latest.current = edits;
    setDraft(edits);
    if (!workErrors({ ...query.data, ...edits }).isValid) {
      setSaveState('idle');
      return;
    }
    setSaveState('saving');
    save.mutate({ edits, version });
  }

  const schedule = query.data && { ...query.data, ...draft };
  const days = schedule?.workDays.split(',') ?? [];
  const selectedDays = DAYS_OF_WEEK.filter((_, index) => days.includes(String(index + 1))).map(day => day.key);
  function toggleDay(day: DayOfWeek) {
    const values = DAYS_OF_WEEK.flatMap((item, index) => {
      const selected = selectedDays.includes(item.key);
      return (item.key === day ? !selected : selected) ? [index + 1] : [];
    });
    edit({ workDays: values.join(',') });
  }
  return { query, schedule, selectedDays, toggleDay, edit, saveState, errors: schedule && workErrors(schedule) };
}
