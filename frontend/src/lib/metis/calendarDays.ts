/**
 * Pure calendar-day arithmetic helpers for Metis.
 * Strictly avoids multiples of 24 hours (86,400,000 ms) across local timestamps,
 * ensuring accuracy across Daylight Saving Time transitions (e.g., Nov 3 2024 in America/Los_Angeles).
 */

export interface CalendarDateParts {
  year: number;
  month: number; // 1-12
  day: number;   // 1-31
}

/**
 * Extracts the calendar date (year, month, day) in the given timezone (default America/Los_Angeles).
 * Handles both plain YYYY-MM-DD and full ISO 8601 strings.
 */
export function parseCalendarParts(
  isoStr: string,
  timeZone: string = 'America/Los_Angeles'
): CalendarDateParts | null {
  if (!isoStr) return null;

  // If plain YYYY-MM-DD without time component, treat as pure calendar date
  const dateOnlyMatch = isoStr.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    return {
      year: parseInt(dateOnlyMatch[1], 10),
      month: parseInt(dateOnlyMatch[2], 10),
      day: parseInt(dateOnlyMatch[3], 10),
    };
  }

  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return null;

  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone,
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  });

  const parts = formatter.formatToParts(d);
  const yearPart = parts.find((p) => p.type === 'year')?.value;
  const monthPart = parts.find((p) => p.type === 'month')?.value;
  const dayPart = parts.find((p) => p.type === 'day')?.value;

  if (!yearPart || !monthPart || !dayPart) return null;

  return {
    year: parseInt(yearPart, 10),
    month: parseInt(monthPart, 10),
    day: parseInt(dayPart, 10),
  };
}

/**
 * Computes exact calendar days between two dates using UTC noon normalization.
 * Positive if endIso is after startIso.
 */
export function calendarDaysBetween(
  startIso: string,
  endIso: string,
  timeZone: string = 'America/Los_Angeles'
): number {
  const start = parseCalendarParts(startIso, timeZone);
  const end = parseCalendarParts(endIso, timeZone);
  if (!start || !end) return 0;

  const startUtc = Date.UTC(start.year, start.month - 1, start.day, 12, 0, 0);
  const endUtc = Date.UTC(end.year, end.month - 1, end.day, 12, 0, 0);

  return Math.round((endUtc - startUtc) / (1000 * 60 * 60 * 24));
}

/**
 * Adds an exact number of calendar days to an ISO date, returning ISO YYYY-MM-DD,
 * formatted display date, and day of week.
 */
export function addCalendarDays(
  startIso: string,
  daysToAdd: number,
  timeZone: string = 'America/Los_Angeles'
): { isoDate: string; dateDisplay: string; weekday: number } {
  const start = parseCalendarParts(startIso, timeZone) || { year: 2024, month: 10, day: 24 };
  const targetDate = new Date(Date.UTC(start.year, start.month - 1, start.day, 12, 0, 0));
  targetDate.setUTCDate(targetDate.getUTCDate() + daysToAdd);

  const year = targetDate.getUTCFullYear();
  const month = String(targetDate.getUTCMonth() + 1).padStart(2, '0');
  const day = String(targetDate.getUTCDate()).padStart(2, '0');
  const isoDate = `${year}-${month}-${day}`;

  const dateDisplay = new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC',
  }).format(targetDate);

  return {
    isoDate,
    dateDisplay,
    weekday: targetDate.getUTCDay(),
  };
}

