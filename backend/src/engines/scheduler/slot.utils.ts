import { Availability, CalendarEvent, DayOfWeek, ScheduleBlock, ScheduleBlockStatus } from '@prisma/client';
import { wallClockInstant, getIsoDateInTimezone } from '../../core/utils/date.js';
import type { PlanningContext } from './types.js';
import { TimeSlot } from './types.js';

export const DAY_OF_WEEK_INDEX_MAP: Record<number, DayOfWeek> = {
  0: DayOfWeek.SUNDAY,
  1: DayOfWeek.MONDAY,
  2: DayOfWeek.TUESDAY,
  3: DayOfWeek.WEDNESDAY,
  4: DayOfWeek.THURSDAY,
  5: DayOfWeek.FRIDAY,
  6: DayOfWeek.SATURDAY,
};

export const DAY_OF_WEEK_STRING_MAP: Record<string, DayOfWeek> = {
  sunday: DayOfWeek.SUNDAY,
  monday: DayOfWeek.MONDAY,
  tuesday: DayOfWeek.TUESDAY,
  wednesday: DayOfWeek.WEDNESDAY,
  thursday: DayOfWeek.THURSDAY,
  friday: DayOfWeek.FRIDAY,
  saturday: DayOfWeek.SATURDAY,
};

/**
 * Maps a Date in UTC or specified timezone to DayOfWeek enum.
 */
export function getDayOfWeekForDate(date: Date, timezone: string = 'UTC'): DayOfWeek {
  try {
    const weekdayStr = new Intl.DateTimeFormat('en-US', {
      weekday: 'long',
      timeZone: timezone,
    }).format(date).toLowerCase();
    return DAY_OF_WEEK_STRING_MAP[weekdayStr] || DayOfWeek.MONDAY;
  } catch {
    const day = date.getUTCDay();
    return DAY_OF_WEEK_INDEX_MAP[day] || DayOfWeek.MONDAY;
  }
}

/**
 * Converts recurring availability records into concrete UTC TimeSlots for a specific calendar day.
 */
export function buildAvailabilitySlotsForDay(
  dayDate: Date,
  availabilityList: Availability[],
  timezone: string = 'UTC'
): TimeSlot[] {
  const targetDayOfWeek = getDayOfWeekForDate(dayDate, timezone);
  const matching = availabilityList.filter((a) => a.dayOfWeek === targetDayOfWeek);

  if (matching.length === 0) {
    return [];
  }

  // Extract year, month, date components in target timezone / UTC
  const date = getIsoDateInTimezone(dayDate, timezone);
  const slots: TimeSlot[] = [];

  for (const avail of matching) {
    const clock = (time: Date) => new Date(date + 'T' + new Date(time).toISOString().slice(11, 19) + 'Z');
    const start = clock(avail.startTime);
    const end = clock(avail.endTime);
    if (end <= start) end.setUTCDate(end.getUTCDate() + 1);
    const slotStart = wallClockInstant(start, timezone);
    const slotEnd = wallClockInstant(end, timezone);

    const durationMinutes = Math.round((slotEnd.getTime() - slotStart.getTime()) / (60 * 1000));
    if (durationMinutes > 0) {
      slots.push({
        startTime: slotStart,
        endTime: slotEnd,
        durationMinutes,
      });
    }
  }

  // Sort and merge overlapping availability intervals
  return mergeOverlappingSlots(slots);
}

/**
 * Merges overlapping or contiguous time slots.
 */
export function mergeOverlappingSlots(slots: TimeSlot[]): TimeSlot[] {
  if (slots.length <= 1) return [...slots];

  const sorted = [...slots].sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
  const merged: TimeSlot[] = [];
  let current = { ...sorted[0]! };

  for (let i = 1; i < sorted.length; i++) {
    const next = sorted[i]!;
    if (next.startTime <= current.endTime) {
      if (next.endTime > current.endTime) {
        current.endTime = next.endTime;
        current.durationMinutes = Math.round(
          (current.endTime.getTime() - current.startTime.getTime()) / (60 * 1000)
        );
      }
    } else {
      merged.push(current);
      current = { ...next };
    }
  }
  merged.push(current);

  return merged;
}

/**
 * Subtracts busy intervals (fixed events, locked blocks) from available slots.
 * Fixed events and locked blocks always win over availability when they overlap.
 */
export function subtractIntervals(
  availableSlots: TimeSlot[],
  busyIntervals: { startTime: Date; endTime: Date }[],
  minSlotMinutes: number = 5
): TimeSlot[] {
  let currentSlots = [...availableSlots];

  // Sort busy intervals chronologically
  const sortedBusy = [...busyIntervals].sort(
    (a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()
  );

  for (const busy of sortedBusy) {
    const bStart = new Date(busy.startTime);
    const bEnd = new Date(busy.endTime);

    if (bEnd <= bStart) continue;

    const nextSlots: TimeSlot[] = [];

    for (const slot of currentSlots) {
      const sStart = new Date(slot.startTime);
      const sEnd = new Date(slot.endTime);

      // 1. No overlap
      if (bEnd <= sStart || bStart >= sEnd) {
        nextSlots.push(slot);
        continue;
      }

      // 2. Overlap occurs: Fixed/locked interval wins!
      // Sub-interval before busy start
      if (bStart > sStart) {
        const durBefore = Math.round((bStart.getTime() - sStart.getTime()) / (60 * 1000));
        if (durBefore >= minSlotMinutes) {
          nextSlots.push({
            startTime: sStart,
            endTime: bStart,
            durationMinutes: durBefore,
          });
        }
      }

      // Sub-interval after busy end
      if (bEnd < sEnd) {
        const durAfter = Math.round((sEnd.getTime() - bEnd.getTime()) / (60 * 1000));
        if (durAfter >= minSlotMinutes) {
          nextSlots.push({
            startTime: bEnd,
            endTime: sEnd,
            durationMinutes: durAfter,
          });
        }
      }
    }

    currentSlots = nextSlots;
  }

  return currentSlots.sort((a, b) => a.startTime.getTime() - b.startTime.getTime());
}

/**
 * Computes free slots for a single day by subtracting fixed CalendarEvents and locked ScheduleBlocks.
 */
export function calculateFreeSlotsForDay(
  dayDate: Date,
  availabilityList: Availability[],
  calendarEvents: CalendarEvent[],
  scheduleBlocks: ScheduleBlock[],
  timezone: string = 'UTC',
  minSlotMinutes: number = 5
): TimeSlot[] {
  const baseSlots = buildAvailabilitySlotsForDay(dayDate, availabilityList, timezone);
  if (baseSlots.length === 0) {
    return [];
  }

  // Identify all busy intervals overlapping this day
  const busyIntervals: { startTime: Date; endTime: Date }[] = [];

  // 1. Fixed calendar events
  for (const event of calendarEvents) {
    // Treat all calendar events or FIXED_EVENT as non-negotiable busy time
    busyIntervals.push({
      startTime: new Date(event.startTime),
      endTime: new Date(event.endTime),
    });
  }

  // 2. Locked schedule blocks, completed blocks, and missed blocks (hard constraints, never moved or overwritten)
  for (const block of scheduleBlocks) {
    if (
      block.isLocked || (block.source !== 'AI' && block.status === 'PLANNED') ||
      block.status === ScheduleBlockStatus.COMPLETED ||
      block.status === ScheduleBlockStatus.MISSED
    ) {
      busyIntervals.push({
        startTime: new Date(block.startTime),
        endTime: new Date(block.endTime),
      });
    }
  }

  return subtractIntervals(baseSlots, busyIntervals, minSlotMinutes);
}

export function planningSlots(context: PlanningContext): TimeSlot[] {
  const zone = context.userTimezone || 'UTC';
  const { startDate, endDate } = context.planningWindow;
  const first = new Date(getIsoDateInTimezone(startDate, zone) + 'T00:00:00Z');
  const last = new Date(getIsoDateInTimezone(endDate, zone) + 'T00:00:00Z');
  const prefs = context.workSchedule;
  const workDays = (prefs?.workDays ?? '1,2,3,4,5').split(',').map(Number);
  const result: TimeSlot[] = [];
  for (let day = first; day <= last; day.setUTCDate(day.getUTCDate() + 1)) {
    const date = day.toISOString().slice(0, 10);
    const instant = (clock: string) => wallClockInstant(new Date(date + 'T' + clock + ':00Z'), zone);
    const hasAvailability = context.availability.length > 0;
    if ((prefs || !hasAvailability) && !workDays.includes(day.getUTCDay() || 7)) continue;
    const start = prefs || !hasAvailability ? instant(prefs?.workHoursStart ?? '09:00') : startDate;
    const end = prefs || !hasAvailability ? instant(prefs?.workHoursEnd ?? '17:00') : endDate;
    const busy = [...context.calendarEvents, ...context.existingScheduleBlocks.filter(b =>
      b.isLocked || b.status === 'MISSED' || b.status === 'COMPLETED' || (b.status === 'PLANNED' && b.source !== 'AI'))];
    const windows = hasAvailability ? buildAvailabilitySlotsForDay(instant('12:00'), context.availability, zone)
      : [{startTime: start, endTime: end}];
    for (const window of windows) {
      const left = new Date(Math.max(+startDate, +start, +window.startTime));
      const right = new Date(Math.min(+endDate, +end, +window.endTime));
      if (right > left) result.push(...subtractIntervals([{startTime:left, endTime:right, durationMinutes:(+right - +left)/60000}], busy, 5));
    }
  }
  return mergeOverlappingSlots(result);
}
