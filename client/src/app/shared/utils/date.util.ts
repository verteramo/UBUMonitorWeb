/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/*********************************************************************
 * Constants & Types
 ********************************************************************/

const MINUTE_MS = 60 * 1000;
const HOUR_MS = 60 * MINUTE_MS;
const DAY_MS = 24 * HOUR_MS;
const MONTH_MS = 30 * DAY_MS;
const YEAR_MS = 365 * DAY_MS;

/**
 * Supported preset output formats for Unix millisecond timestamp formatting.
 * Examples:
 * - 'datetime': <DD>/<MM>/<YYYY> <HH>:<mm>:<ss>
 * - 'medium': <Mon> <DD>, <YYYY>
 * - 'date': <DD>/<MM>/<YY>
 * - 'time': <HH>:<mm>:<ss>
 * - 'hour': <HH>
 * - 'weekday': <Mon>
 * - 'month': <Mon>
 * - 'relative': <N>m | <N>d | <N>h | <N>min | Just now
 */
export type TimestampFormat =
  | 'datetimefull'
  | 'datetime'
  | 'medium'
  | 'date'
  | 'time'
  | 'hour'
  | 'weekday'
  | 'month'
  | 'relative';

/**
 * Inclusive [start, end] timestamp interval tuple.
 */
export type TimestampRange = readonly [start: number, end: number];

/**
 * Day boundary selector used when normalizing a Date to start or end of day.
 */
export type DayBoundary = 'start' | 'end';

const FORMAT_OPTIONS: Record<Exclude<TimestampFormat, 'relative'>, Intl.DateTimeFormatOptions> = {
  datetimefull: {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  },
  datetime: {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  },
  medium: {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
  },
  date: {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
  },
  time: {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  },
  hour: {
    hour: '2-digit',
  },
  weekday: {
    weekday: 'short',
  },
  month: {
    month: 'short',
  },
};

const dateTimeFormatterCache = new Map<string, Intl.DateTimeFormat>();

/**
 * Retrieves or initializes a cached {@link Intl.DateTimeFormat} for the given locale and format.
 *
 * @param locale BCP 47 locale identifier.
 * @param format Preset calendar/time format.
 * @returns Cached `Intl.DateTimeFormat` instance.
 */
function getDateTimeFormatter(
  locale: string,
  format: Exclude<TimestampFormat, 'relative'>,
): Intl.DateTimeFormat {
  const cacheKey = `${locale}:${format}`;
  let formatter = dateTimeFormatterCache.get(cacheKey);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat(locale, FORMAT_OPTIONS[format]);
    dateTimeFormatterCache.set(cacheKey, formatter);
  }
  return formatter;
}

/*********************************************************************
 * Boundary Conversions (Seconds <-> Milliseconds)
 ********************************************************************/

/**
 * Converts a Unix timestamp in seconds to Unix milliseconds.
 *
 * @param timestampSeconds Unix timestamp in seconds.
 * @returns Unix timestamp in milliseconds.
 */
export function secondsToMs(timestampSeconds: number): number {
  return timestampSeconds * 1000;
}

/**
 * Converts a Unix timestamp in milliseconds to Unix seconds (floored).
 *
 * @param timestampMs Unix timestamp in milliseconds.
 * @returns Unix timestamp in seconds.
 */
export function msToSeconds(timestampMs: number): number {
  return Math.floor(timestampMs / 1000);
}

/**
 * Converts an inclusive timestamp range from Unix seconds to Unix milliseconds.
 *
 * @param rangeSeconds Tuple of `[start, end]` timestamps in Unix seconds.
 * @returns Tuple of `[start, end]` timestamps in Unix milliseconds.
 */
export function rangeSecondsToMs(rangeSeconds: TimestampRange): TimestampRange {
  return [secondsToMs(rangeSeconds[0]), secondsToMs(rangeSeconds[1])];
}

/**
 * Converts an inclusive timestamp range from Unix milliseconds to Unix seconds.
 *
 * @param rangeMs Tuple of `[start, end]` timestamps in Unix milliseconds.
 * @returns Tuple of `[start, end]` timestamps in Unix seconds.
 */
export function rangeMsToSeconds(rangeMs: TimestampRange): TimestampRange {
  return [msToSeconds(rangeMs[0]), msToSeconds(rangeMs[1])];
}

/*********************************************************************
 * Date & Timestamp Helpers (Unix Milliseconds)
 ********************************************************************/

/**
 * Formats a Unix millisecond timestamp as elapsed time relative to `nowMs`.
 *
 * @param timestampMs Unix timestamp in milliseconds, or `null`/`undefined` when absent.
 * @param nowMs Reference current time in Unix milliseconds.
 * @returns Localized relative elapsed-time string, or `Never` when absent.
 */
export function formatTimeAgo(timestampMs: number | null | undefined, nowMs: number): string {
  if (!timestampMs) {
    return $localize`:@@common.never:Never`;
  }

  const diff = nowMs - timestampMs;

  if (diff >= YEAR_MS) {
    const years = Math.floor(diff / YEAR_MS);
    const months = Math.floor((diff % YEAR_MS) / MONTH_MS);
    return months > 0 ? $localize`:@@shared.yM:${years}y ${months}m` : $localize`:@@shared.y:${years}y`;
  }

  if (diff >= MONTH_MS) {
    return $localize`:@@shared.m:${Math.floor(diff / MONTH_MS)}m`;
  }

  if (diff >= DAY_MS) {
    return $localize`:@@shared.d:${Math.floor(diff / DAY_MS)}d`;
  }

  if (diff >= HOUR_MS) {
    return $localize`:@@shared.h:${Math.floor(diff / HOUR_MS)}h`;
  }

  if (diff >= MINUTE_MS) {
    return $localize`:@@shared.min:${Math.floor(diff / MINUTE_MS)}min`;
  }

  return $localize`:@@shared.justNow:Just now`;
}

/**
 * Formats a Unix millisecond timestamp into a localized date/time string or relative time.
 *
 * @param timestampMs Unix timestamp in milliseconds, or `null`/`undefined`.
 * @param locale BCP 47 locale identifier.
 * @param format Preset calendar/time format or `'relative'`.
 * @param nowMs Optional reference current time in Unix milliseconds for `'relative'`.
 * @returns Localized formatted string.
 */
export function formatTimestampMs(
  timestampMs: number | null | undefined,
  locale: string,
  format: TimestampFormat,
  nowMs?: number,
): string {
  if (format === 'relative') {
    return formatTimeAgo(timestampMs, nowMs ?? Date.now());
  }

  if (!timestampMs) {
    return '';
  }

  return getDateTimeFormatter(locale, format).format(timestampMs);
}

/**
 * Normalizes a {@link Date} to the local start (`00:00:00.000`) or end (`23:59:59.999`)
 * of its calendar day and returns the Unix timestamp in milliseconds.
 *
 * @param date Target `Date` instance.
 * @param boundary Day boundary (`'start'` or `'end'`).
 * @returns Unix timestamp in milliseconds.
 */
export function dateToBoundaryMs(date: Date, boundary: DayBoundary): number {
  const boundaryDate =
    boundary === 'start'
      ? new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0)
      : new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);

  return boundaryDate.getTime();
}
