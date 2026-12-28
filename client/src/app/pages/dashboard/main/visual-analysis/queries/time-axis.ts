/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { binarySearchIndex } from '@shared/utils/array.util';
import { TimestampRange, formatTimestampMs } from '@shared/utils/date.util';

/*********************************************************************
 * Types & Constants
 ********************************************************************/

/* Supported time-grouping modes for log analytics queries ('all' collapses into a single bucket). */
export type TimeGrouping = 'day' | 'week' | 'month' | 'hour' | 'weekday' | 'all';

type CalendarTimeGrouping = Extract<TimeGrouping, 'day' | 'week' | 'month'>;

/* Discretized time-axis projection operating exclusively in Unix milliseconds. */
export type TimeAxisView = {
  effectiveGrouping: TimeGrouping;
  effectiveRange: TimestampRange;
  bucketCount: number;
  labels: readonly string[];
  resolveBucketIndex: (timestampMs: number) => number;
};

type InternalTimeAxis = {
  buckets: readonly number[];
  effectiveRange: TimestampRange;
  resolveBucketIndex: (timestampMs: number) => number;
};

/** Reference Monday (2024-01-01 00:00 UTC) used to format localized weekday names by day offset. */
const WEEKDAY_FORMATTER_BASE_MS = Date.UTC(2024, 0, 1);

const DAY_MS = 86_400_000;

/*********************************************************************
 * Helpers
 ********************************************************************/

/**
 * Creates a zero-based sequential index array of the specified length.
 *
 * @param length Number of sequential indices to generate.
 * @returns Array `[0, 1, ..., length - 1]`.
 */
function createCyclicBuckets(length: number): readonly number[] {
  return Array.from({ length }, (_, index) => index);
}

const ALL_BUCKETS = createCyclicBuckets(1);
const HOUR_BUCKETS = createCyclicBuckets(24);
const WEEKDAY_BUCKETS = createCyclicBuckets(7);

/**
 * Returns the ISO-style zero-based day of the week (`0` = Monday .. `6` = Sunday)
 * for a local `Date` instance.
 *
 * @param date Local `Date` to evaluate.
 * @returns Zero-based weekday index from `0` (Monday) to `6` (Sunday).
 */
function getIsoWeekday(date: Date): number {
  return (date.getDay() + 6) % 7;
}

/**
 * Creates a `Date` cursor aligned to local midnight (`00:00:00.000`) at the start
 * of the calendar bucket containing the given timestamp.
 *
 * @param timestampMs Unix timestamp in milliseconds.
 * @param grouping Calendar granularity (`'day'`, `'week'`, or `'month'`).
 * @returns Local `Date` positioned at the start of the corresponding calendar bucket.
 */
function startCalendarCursor(timestampMs: number, grouping: CalendarTimeGrouping): Date {
  const date = new Date(timestampMs);
  const year = date.getFullYear();
  const month = date.getMonth();

  switch (grouping) {
    case 'day':
      return new Date(year, month, date.getDate());
    case 'week':
      return new Date(year, month, date.getDate() - getIsoWeekday(date));
    case 'month':
      return new Date(year, month, 1);
  }
}

/**
 * Advances a mutable `Date` cursor in-place by one calendar bucket step.
 *
 * @param cursor Mutable `Date` cursor positioned at a bucket boundary.
 * @param grouping Calendar granularity (`'day'`, `'week'`, or `'month'`).
 * @returns Updated Unix timestamp in milliseconds.
 */
function stepCalendarCursor(cursor: Date, grouping: CalendarTimeGrouping): number {
  switch (grouping) {
    case 'day':
      return cursor.setDate(cursor.getDate() + 1);
    case 'week':
      return cursor.setDate(cursor.getDate() + 7);
    case 'month':
      return cursor.setMonth(cursor.getMonth() + 1);
  }
}

/**
 * Builds an {@link InternalTimeAxis} whose bucket index is evaluated directly via a projection
 * callback whenever a timestamp falls within `range`, or `-1` otherwise.
 *
 * @param buckets Prebuilt canonical bucket indices for the axis.
 * @param range Inclusive `[startMs, endMs]` interval in Unix milliseconds.
 * @param extractIndex Projection function mapping an in-range timestamp to its bucket index.
 * @returns Configured {@link InternalTimeAxis}.
 */
function buildDirectAxis(
  buckets: readonly number[],
  range: TimestampRange,
  extractIndex: (timestampMs: number) => number,
): InternalTimeAxis {
  const [startMs, endMs] = range;
  return {
    buckets,
    effectiveRange: range,
    resolveBucketIndex: (ts) => (ts >= startMs && ts <= endMs ? extractIndex(ts) : -1),
  };
}

/**
 * Projects an inclusive Unix-millisecond interval onto discrete bucket descriptors.
 *
 * For calendar groupings (`'day'`, `'week'`, `'month'`), the returned effective range expands
 * to cover complete start and end bucket boundaries (such as full weeks or full months).
 *
 * @param grouping Target time-grouping granularity.
 * @param range Inclusive `[startMs, endMs]` interval in Unix milliseconds.
 * @returns Configured {@link InternalTimeAxis}.
 */
function buildInternalAxis(grouping: TimeGrouping, range: TimestampRange): InternalTimeAxis {
  const [startMs, endMs] = range;

  if (endMs < startMs) {
    return {
      buckets: [],
      effectiveRange: range,
      resolveBucketIndex: () => -1,
    };
  }

  switch (grouping) {
    case 'all':
      return buildDirectAxis(ALL_BUCKETS, range, () => 0);

    case 'hour': {
      const scratchDate = new Date(0);
      return buildDirectAxis(HOUR_BUCKETS, range, (ts) => {
        scratchDate.setTime(ts);
        return scratchDate.getHours();
      });
    }

    case 'weekday': {
      const scratchDate = new Date(0);
      return buildDirectAxis(WEEKDAY_BUCKETS, range, (ts) => {
        scratchDate.setTime(ts);
        return getIsoWeekday(scratchDate);
      });
    }

    case 'day':
    case 'week':
    case 'month': {
      const cursor = startCalendarCursor(startMs, grouping);
      const limitMs = startCalendarCursor(endMs, grouping).getTime();
      const buckets: number[] = [];

      for (
        let currentMs = cursor.getTime();
        currentMs <= limitMs;
        currentMs = stepCalendarCursor(cursor, grouping)
      ) {
        buckets.push(currentMs);
      }

      const expandedStartMs = buckets.length > 0 ? buckets[0] : startMs;
      const expandedEndMs =
        buckets.length > 0
          ? stepCalendarCursor(new Date(buckets[buckets.length - 1]), grouping) - 1
          : endMs;

      return {
        buckets,
        effectiveRange: [expandedStartMs, expandedEndMs],
        resolveBucketIndex: (ts) =>
          buckets.length === 0 || ts < expandedStartMs || ts > expandedEndMs
            ? -1
            : binarySearchIndex(buckets, (bucketStart) => bucketStart > ts) - 1,
      };
    }
  }
}

/**
 * Formats bucket descriptors (canonical indices or bucket start timestamps in Unix milliseconds)
 * into localized axis labels.
 *
 * @param grouping Active time-grouping mode.
 * @param buckets Bucket descriptors for the axis.
 * @param locale BCP 47 locale identifier used for date and weekday formatting.
 * @returns Ordered array of localized display labels matching {@link buckets}.
 */
function formatBucketLabels(
  grouping: TimeGrouping,
  buckets: readonly number[],
  locale: string,
): string[] {
  switch (grouping) {
    case 'all':
      return [$localize`:@@common.total:Total`];

    case 'hour':
      return buckets.map((hour) => String(hour).padStart(2, '0'));

    case 'weekday':
      return buckets.map((dayIdx) =>
        formatTimestampMs(WEEKDAY_FORMATTER_BASE_MS + dayIdx * DAY_MS, locale, 'weekday'),
      );

    case 'month':
      return buckets.map((tsMs) => formatTimestampMs(tsMs, locale, 'month'));

    case 'day':
    case 'week':
    default:
      return buckets.map((tsMs) => formatTimestampMs(tsMs, locale, 'date'));
  }
}

/*********************************************************************
 * Public API
 ********************************************************************/

/**
 * Projects an inclusive Unix-millisecond interval onto discrete time buckets, returning the
 * resolved grouping, expanded query bounds, localized axis labels, and bucket lookup function.
 *
 * Callers working with Unix seconds (such as Moodle log timestamps) should convert their
 * inputs/outputs to milliseconds at the boundary before invoking this function.
 *
 * @param grouping Requested time-grouping mode.
 * @param range Inclusive `[startMs, endMs]` interval in Unix milliseconds.
 * @param locale BCP 47 locale identifier for axis labels.
 * @param options Optional behavior flags (`collapseAll` keeps `'all'` as one bucket instead of `'day'`).
 * @returns Configured {@link TimeAxisView}.
 */
export function createTimeAxisView(
  grouping: TimeGrouping,
  range: TimestampRange,
  locale: string,
  options?: { collapseAll?: boolean },
): TimeAxisView {
  const effectiveGrouping: TimeGrouping =
    grouping === 'all' && !options?.collapseAll ? 'day' : grouping;

  const { buckets, effectiveRange, resolveBucketIndex } = buildInternalAxis(
    effectiveGrouping,
    range,
  );

  return {
    effectiveGrouping,
    effectiveRange,
    bucketCount: buckets.length,
    labels: formatBucketLabels(effectiveGrouping, buckets, locale),
    resolveBucketIndex,
  };
}
