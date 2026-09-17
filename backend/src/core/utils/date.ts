export type DateRangeType = 'today' | 'tomorrow' | 'week' | 'month';

export interface DateRange {
  start: Date;
  end: Date;
}

export interface UserDateRangeBounds extends DateRange {
  todayStr: string;
  tomorrowStr: string;
}

/**
 * Gets a Date representing "now" in user's timezone, or extracts the YYYY-MM-DD components.
 */
export function getIsoDateInTimezone(date: Date = new Date(), timezone: string = 'UTC'): string {
  try {
    const formatter = new Intl.DateTimeFormat('en-CA', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
    return formatter.format(date); // returns YYYY-MM-DD in en-CA locale
  } catch {
    return date.toISOString().split('T')[0];
  }
}

/**
 * Calculates start and end timestamps for ranges matching user's local timezone.
 */
export function getDateRangeBounds(
  range: DateRangeType = 'today',
  referenceDate = new Date(),
  timezone: string = 'UTC'
): DateRange {
  const todayStr = getIsoDateInTimezone(referenceDate, timezone);
  const [year, month, day] = todayStr.split('-').map(Number);

  // Use midnight of that day in UTC reference
  const start = new Date(Date.UTC(year, month - 1, day, 0, 0, 0, 0));
  const end = new Date(Date.UTC(year, month - 1, day, 23, 59, 59, 999));

  if (range === 'today') {
    return { start, end };
  }

  if (range === 'tomorrow') {
    start.setUTCDate(start.getUTCDate() + 1);
    end.setUTCDate(end.getUTCDate() + 1);
    return { start, end };
  }

  if (range === 'week') {
    // Current week starting from Monday
    const dayOfWeek = start.getUTCDay(); // 0 is Sunday, 1 is Monday...
    const diffToMonday = (dayOfWeek === 0 ? -6 : 1) - dayOfWeek;
    start.setUTCDate(start.getUTCDate() + diffToMonday);
    end.setUTCDate(start.getUTCDate() + 6);
    end.setUTCHours(23, 59, 59, 999);
    return { start, end };
  }

  if (range === 'month') {
    start.setUTCDate(1);
    end.setUTCMonth(end.getUTCMonth() + 1, 0); // last day of month
    end.setUTCHours(23, 59, 59, 999);
    return { start, end };
  }

  return { start, end };
}

export function getUserDateContext(timezone: string = 'UTC', referenceDate = new Date()) {
  const todayStr = getIsoDateInTimezone(referenceDate, timezone);
  const tomorrowDate = new Date(referenceDate.getTime() + 86400000);
  const tomorrowStr = getIsoDateInTimezone(tomorrowDate, timezone);

  const todayBounds = getDateRangeBounds('today', referenceDate, timezone);
  const tomorrowBounds = getDateRangeBounds('tomorrow', referenceDate, timezone);
  const weekBounds = getDateRangeBounds('week', referenceDate, timezone);

  return {
    todayStr,
    tomorrowStr,
    todayBounds,
    tomorrowBounds,
    weekBounds,
  };
}

export function parseTimeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(':').map(Number);
  return (hours || 0) * 60 + (minutes || 0);
}

export function minutesToTimeString(totalMinutes: number): string {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}`;
}

export function isSameDay(d1: Date, d2: Date): boolean {
  return (
    d1.getFullYear() === d2.getFullYear() &&
    d1.getMonth() === d2.getMonth() &&
    d1.getDate() === d2.getDate()
  );
}

export function addMinutesToDate(date: Date, minutes: number): Date {
  return new Date(date.getTime() + minutes * 60 * 1000);
}
