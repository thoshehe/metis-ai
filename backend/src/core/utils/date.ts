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
export function wallClockInstant(local: Date, timezone: string): Date {
  const format = new Intl.DateTimeFormat('sv-SE', { timeZone: timezone, dateStyle: 'short', timeStyle: 'medium', hourCycle: 'h23' });
  let time = +local;
  for (let i = 0; i < 4; i++) {
    const rendered = format.format(new Date(time)).replace(' ', 'T');
    const delta = +local - Date.parse(rendered + 'Z');
    if (!delta) break;
    time += delta;
  }
  return new Date(time);
}

export function getDateRangeBounds(
  range: DateRangeType = 'today',
  referenceDate = new Date(),
  timezone: string = 'UTC'
): DateRange {
  const local = new Date(getIsoDateInTimezone(referenceDate, timezone) + 'T00:00:00Z');
  if (range === 'tomorrow') local.setUTCDate(local.getUTCDate() + 1);
  if (range === 'week') local.setUTCDate(local.getUTCDate() - (local.getUTCDay() + 6) % 7);
  if (range === 'month') local.setUTCDate(1);
  const next = new Date(local);
  if (range === 'month') next.setUTCMonth(next.getUTCMonth() + 1);
  else next.setUTCDate(next.getUTCDate() + (range === 'week' ? 7 : 1));
  return { start: wallClockInstant(local, timezone), end: new Date(+wallClockInstant(next, timezone) - 1) };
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
