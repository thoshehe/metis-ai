import { Availability, CalendarEvent, DayOfWeek, ScheduleBlock, ScheduleBlockStatus } from '@prisma/client';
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
  const year = dayDate.getUTCFullYear();
  const month = dayDate.getUTCMonth();
  const day = dayDate.getUTCDate();

  const slots: TimeSlot[] = [];

  for (const avail of matching) {
    const startObj = new Date(avail.startTime);
    const endObj = new Date(avail.endTime);

    const startH = startObj.getUTCHours();
    const startM = startObj.getUTCMinutes();
    const endH = endObj.getUTCHours();
    const endM = endObj.getUTCMinutes();

    const slotStart = new Date(Date.UTC(year, month, day, startH, startM, 0, 0));
    let slotEnd = new Date(Date.UTC(year, month, day, endH, endM, 0, 0));

    // Handle spanning midnight if end is strictly before start
    if (slotEnd <= slotStart) {
      slotEnd = new Date(slotEnd.getTime() + 24 * 60 * 60 * 1000);
    }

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
      block.isLocked ||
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
