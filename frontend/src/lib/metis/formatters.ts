/**
 * Metis Duration and Time Formatting Helpers
 * Strict adherence to DESIGN.md Section 1 & Section 3:
 * Geist interface copy, JetBrains Mono numbers, ISO timestamps with offsets.
 */

/**
 * Formats minutes into standard compact duration string (e.g. 282 -> "4h 42m", 60 -> "1h", 45 -> "45m").
 */
export function formatMinutesToHoursMinutes(totalMinutes: number, padZero: boolean = true): string {
  if (isNaN(totalMinutes) || totalMinutes <= 0) {
    return '0m';
  }

  const hours = Math.floor(totalMinutes / 60);
  const minutes = Math.round(totalMinutes % 60);

  if (hours === 0) {
    return `${minutes}m`;
  }
  if (minutes === 0) {
    return `${hours}h`;
  }
  const minStr = padZero && minutes < 10 ? `0${minutes}` : `${minutes}`;
  return `${hours}h ${minStr}m`;
}

/**
 * Formats duration options matching DESIGN.md Section 1 line 26:
 * strictly 30m, 1h, 90m, 2h (90m replaces 1h 30m).
 */
export function formatDurationOption(minutes: number): string {
  switch (minutes) {
    case 30:
      return '30m';
    case 60:
      return '1h';
    case 90:
      return '90m';
    case 120:
      return '2h';
    default:
      return formatMinutesToHoursMinutes(minutes);
  }
}

/**
 * Formats a ratio as a percentage string (e.g. 68 -> "68%").
 */
export function formatPercentage(value: number, total: number = 100): string {
  if (isNaN(value) || total <= 0) return '0%';
  const clamped = Math.max(0, Math.min(100, Math.round((value / total) * 100)));
  return `${clamped}%`;
}

/**
 * Formats an ISO 8601 string into localized 12-hour time format (e.g. "3:56 PM").
 * Default timezone: America/Los_Angeles (PDT UTC-7) per DESIGN.md Section 1.
 */
export function formatIsoTime(isoString: string, timeZone: string = 'America/Los_Angeles'): string {
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone,
    }).format(date);
  } catch {
    return '';
  }
}

/**
 * Formats an ISO 8601 string into short weekday and date (e.g. "Thu, Oct 24").
 * Default timezone: America/Los_Angeles (PDT UTC-7) per DESIGN.md Section 1.
 */
export function formatIsoDate(isoString: string, timeZone: string = 'America/Los_Angeles'): string {
  try {
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return '';
    return new Intl.DateTimeFormat('en-US', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      timeZone,
    }).format(date);
  } catch {
    return '';
  }
}

/**
 * Derives dynamic suggestion copy for Home and Plan rebalance proposals.
 * Evaluates projected impact on today's focus hours and tomorrow's target capacity.
 */
export function deriveSuggestionCopy(
  todayProjectedMinutes: number,
  tomorrowProjectedMinutes: number,
  dailyTargetMinutes: number
): string {
  const todayFormatted = formatMinutesToHoursMinutes(todayProjectedMinutes);
  if (tomorrowProjectedMinutes <= dailyTargetMinutes) {
    return `Brings today to ${todayFormatted}, and tomorrow stays under target.`;
  }
  const overage = tomorrowProjectedMinutes - dailyTargetMinutes;
  const overageFormatted = formatMinutesToHoursMinutes(overage);
  return `Brings today to ${todayFormatted}, but tomorrow would run ${overageFormatted} over.`;
}


