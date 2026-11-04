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

/**
 * Formats goal effort rates and capacities (e.g. 302m -> "5h", 898m -> "15h", 605m -> "10h 5m", 197m -> "3h 17m").
 * Rounds near-exact hours (within 2 minutes) to whole hours, otherwise formats compact duration without zero-padding.
 */
export function formatGoalDuration(
  minutes: number,
  roundMode: 'round' | 'floor' = 'round'
): string {
  if (isNaN(minutes) || minutes <= 0) return '0m';
  const val = roundMode === 'round' ? Math.round(minutes) : Math.floor(minutes);
  const remainder = val % 60;
  if (remainder <= 3 || remainder >= 57) {
    return formatMinutesToHoursMinutes(Math.round(val / 60) * 60, false);
  }
  return formatMinutesToHoursMinutes(val, false);
}

/**
 * Derives the goal explanation line.
 * e.g. "Needs 5h a week; you have room for 20h."
 */
export function formatGoalReason(
  neededPerWeek: number,
  room: number,
  weeksLeft: number
): string {
  if (weeksLeft <= 0) {
    return 'Due date has passed; no room remaining.';
  }
  const neededStr = formatGoalDuration(neededPerWeek, 'round');
  const roomStr = formatGoalDuration(Math.max(0, room), 'floor');
  return `Needs ${neededStr} a week; you have room for ${roomStr}.`;
}



