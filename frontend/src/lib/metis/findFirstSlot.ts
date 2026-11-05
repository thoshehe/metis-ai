import { parseCalendarParts, addCalendarDays } from './calendarDays';

export interface TimeWindow {
  startHour: number;
  startMinute: number;
  endHour: number;
  endMinute: number;
}

export interface SlotCandidate {
  startIso: string;
  endIso: string;
  startFormatted: string; // e.g. "10:45 AM"
  endFormatted: string;   // e.g. "12:30 PM"
  dateFormatted: string;  // e.g. "Fri, Oct 25"
  weekdayName: string;    // e.g. "Friday"
  summary: string;        // e.g. "Fri, Oct 25, 10:45 AM-12:30 PM"
}

export interface BusyBlockInput {
  startIso: string;
  endIso: string;
}

const DEFAULT_WORKING_HOURS: TimeWindow = {
  startHour: 9,
  startMinute: 0,
  endHour: 18,
  endMinute: 0,
};

const DEFAULT_BREAK_WINDOW: TimeWindow = {
  startHour: 12,
  startMinute: 30,
  endHour: 13,
  endMinute: 30,
};

function formatClockTime(hour24: number, minute: number): string {
  const period = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  const minuteStr = String(minute).padStart(2, '0');
  return `${hour12}:${minuteStr} ${period}`;
}

function getTzOffsetString(isoDate: string): string {
  const d = new Date(`${isoDate}T12:00:00Z`);
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    timeZoneName: 'longOffset',
  }).formatToParts(d);
  const tzPart = parts.find((p) => p.type === 'timeZoneName')?.value;
  if (tzPart && tzPart.startsWith('GMT')) {
    return tzPart.replace('GMT', '');
  }
  return '-07:00';
}

/**
 * Pure helper that finds the earliest contiguous free slot for durationMinutes.
 * - Starts no earlier than 9:00 on workdays (Mon-Fri).
 * - Fits entirely before the break (12:30) or after it (13:30 to 18:00).
 * - Never overlaps the break window or any existing block.
 * - If on today, starts at the next 5-minute mark after fromDate.
 * - Skips weekends.
 */
// PLACEHOLDER: replaced by the workload engine
export function findFirstSlot(
  durationMinutes: number,
  fromDate: string,
  workingHours: TimeWindow = DEFAULT_WORKING_HOURS,
  breakWindow: TimeWindow = DEFAULT_BREAK_WINDOW,
  blocks: BusyBlockInput[] = [],
  searchDays: number = 14
): SlotCandidate | null {
  if (durationMinutes <= 0) return null;

  const morningStartMin = workingHours.startHour * 60 + workingHours.startMinute; // 540 (9:00)
  const morningEndMin = breakWindow.startHour * 60 + breakWindow.startMinute;     // 750 (12:30)
  const afternoonStartMin = breakWindow.endHour * 60 + breakWindow.endMinute;    // 810 (13:30)
  const afternoonEndMin = workingHours.endHour * 60 + workingHours.endMinute;     // 1080 (18:00)

  const initialParts = parseCalendarParts(fromDate);
  if (!initialParts) return null;

  // Extract initial clock time from fromDate in America/Los_Angeles
  const initialDateObj = new Date(fromDate);
  const initialTimeParts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Los_Angeles',
    hour: 'numeric',
    minute: 'numeric',
    hour12: false,
  }).formatToParts(initialDateObj);
  const fromHourStr = initialTimeParts.find((p) => p.type === 'hour')?.value;
  const fromMinuteStr = initialTimeParts.find((p) => p.type === 'minute')?.value;
  const fromHour = fromHourStr ? parseInt(fromHourStr, 10) : 9;
  const fromMinute = fromMinuteStr ? parseInt(fromMinuteStr, 10) : 0;

  for (let dayOffset = 0; dayOffset < searchDays; dayOffset++) {
    const dayInfo = addCalendarDays(fromDate, dayOffset);
    // Mon = 1, Tue = 2, Wed = 3, Thu = 4, Fri = 5, Sat = 6, Sun = 0
    if (dayInfo.weekday === 0 || dayInfo.weekday === 6) {
      // Skip weekends
      continue;
    }

    const isoDate = dayInfo.isoDate;
    const isToday = dayOffset === 0;
    const tzOffset = getTzOffsetString(isoDate);

    // Filter busy blocks on this calendar day in America/Los_Angeles
    const dayBlocks = blocks
      .map((b) => {
        const startParts = parseCalendarParts(b.startIso);
        const endParts = parseCalendarParts(b.endIso);
        if (!startParts || !endParts) return null;

        const blockIsoDate = `${startParts.year}-${String(startParts.month).padStart(2, '0')}-${String(
          startParts.day
        ).padStart(2, '0')}`;
        if (blockIsoDate !== isoDate) return null;

        // Parse block hours/minutes in America/Los_Angeles
        const bStartObj = new Date(b.startIso);
        const bEndObj = new Date(b.endIso);

        const bStartParts = new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/Los_Angeles',
          hour: 'numeric',
          minute: 'numeric',
          hour12: false,
        }).formatToParts(bStartObj);

        const bEndParts = new Intl.DateTimeFormat('en-US', {
          timeZone: 'America/Los_Angeles',
          hour: 'numeric',
          minute: 'numeric',
          hour12: false,
        }).formatToParts(bEndObj);

        const sH = parseInt(bStartParts.find((p) => p.type === 'hour')?.value || '0', 10);
        const sM = parseInt(bStartParts.find((p) => p.type === 'minute')?.value || '0', 10);
        const eH = parseInt(bEndParts.find((p) => p.type === 'hour')?.value || '0', 10);
        const eM = parseInt(bEndParts.find((p) => p.type === 'minute')?.value || '0', 10);

        return {
          start: sH * 60 + sM,
          end: eH * 60 + eM,
        };
      })
      .filter((b): b is { start: number; end: number } => b !== null)
      .sort((a, b) => a.start - b.start);

    // Compute minimum starting minute on this day
    let earliestPossibleMin = morningStartMin;
    if (isToday) {
      // Next 5-minute mark after fromDate
      const next5Min = Math.ceil(fromMinute / 5) * 5;
      const roundedFromMin = fromHour * 60 + next5Min;
      earliestPossibleMin = Math.max(morningStartMin, roundedFromMin);
    }

    // Two candidate intervals: Morning [morningStartMin, morningEndMin], Afternoon [afternoonStartMin, afternoonEndMin]
    const intervals: Array<{ windowStart: number; windowEnd: number }> = [
      { windowStart: morningStartMin, windowEnd: morningEndMin },
      { windowStart: afternoonStartMin, windowEnd: afternoonEndMin },
    ];

    for (const interval of intervals) {
      let candidateStart = Math.max(interval.windowStart, earliestPossibleMin);
      if (candidateStart >= interval.windowEnd) {
        continue;
      }

      // Check busy blocks inside this interval
      const relevantBlocks = dayBlocks.filter(
        (b) => b.end > candidateStart && b.start < interval.windowEnd
      );

      for (const block of relevantBlocks) {
        const gap = block.start - candidateStart;
        if (gap >= durationMinutes) {
          // Found a slot before this block!
          const slotStartMin = candidateStart;
          const slotEndMin = candidateStart + durationMinutes;
          return buildSlotCandidate(isoDate, slotStartMin, slotEndMin, tzOffset, dayInfo.dateDisplay, dayInfo.weekday);
        }
        // Advance candidateStart past the block
        candidateStart = Math.max(candidateStart, block.end);
      }

      // Check remaining gap after all blocks in this interval
      const finalGap = interval.windowEnd - candidateStart;
      if (finalGap >= durationMinutes) {
        const slotStartMin = candidateStart;
        const slotEndMin = candidateStart + durationMinutes;
        return buildSlotCandidate(isoDate, slotStartMin, slotEndMin, tzOffset, dayInfo.dateDisplay, dayInfo.weekday);
      }
    }
  }

  return null;
}

function buildSlotCandidate(
  isoDate: string,
  startMin: number,
  endMin: number,
  tzOffset: string,
  dateDisplay: string,
  weekday: number
): SlotCandidate {
  const startHour = Math.floor(startMin / 60);
  const startMinute = startMin % 60;
  const endHour = Math.floor(endMin / 60);
  const endMinute = endMin % 60;

  const startHourStr = String(startHour).padStart(2, '0');
  const startMinStr = String(startMinute).padStart(2, '0');
  const endHourStr = String(endHour).padStart(2, '0');
  const endMinStr = String(endMinute).padStart(2, '0');

  const startIso = `${isoDate}T${startHourStr}:${startMinStr}:00${tzOffset}`;
  const endIso = `${isoDate}T${endHourStr}:${endMinStr}:00${tzOffset}`;

  const startFormatted = formatClockTime(startHour, startMinute);
  const endFormatted = formatClockTime(endHour, endMinute);

  const weekdays = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const weekdayName = weekdays[weekday] || '';

  return {
    startIso,
    endIso,
    startFormatted,
    endFormatted,
    dateFormatted: dateDisplay,
    weekdayName,
    summary: `${dateDisplay}, ${startFormatted}-${endFormatted}`,
  };
}

