/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { Pipe, PipeTransform } from '@angular/core';

/**
 * Duration of one minute in milliseconds.
 */
const MINUTE_MS = 60 * 1000;

/**
 * Duration of one hour in milliseconds.
 */
const HOUR_MS = 60 * MINUTE_MS;

/**
 * Duration of one day in milliseconds.
 */
const DAY_MS = 24 * HOUR_MS;

/**
 * Approximate duration of one month (30 days) in milliseconds.
 */
const MONTH_MS = 30 * DAY_MS;

/**
 * Approximate duration of one year (365 days) in milliseconds.
 */
const YEAR_MS = 365 * DAY_MS;

/**
 * Pipe that transforms a Unix timestamp (in seconds) into a localized relative elapsed-time string
 * (e.g., `Just now`, `5min`, `2h`, `3d`, `4m`, `1y 2m`, or `Never`).
 */
@Pipe({
  name: 'timeAgo',
  standalone: true,
})
export class TimeAgoPipe implements PipeTransform {
  /**
   * Formats elapsed time between current timestamp and provided Unix timestamp in seconds.
   *
   * @param value Unix timestamp in seconds, or `null` when no timestamp is available.
   * @returns Localized relative time string, or `Never` when `value` is falsy.
   */
  transform(value: number | null): string {
    if (!value) {
      return $localize`Never`;
    }

    const diff = Date.now() - value * 1000;

    if (diff >= YEAR_MS) {
      const years = Math.floor(diff / YEAR_MS);
      const months = Math.floor((diff % YEAR_MS) / MONTH_MS);
      return months > 0 ? $localize`${years}y ${months}m` : $localize`${years}y`;
    }

    if (diff >= MONTH_MS) {
      return $localize`${Math.floor(diff / MONTH_MS)}m`;
    }

    if (diff >= DAY_MS) {
      return $localize`${Math.floor(diff / DAY_MS)}d`;
    }

    if (diff >= HOUR_MS) {
      return $localize`${Math.floor(diff / HOUR_MS)}h`;
    }

    if (diff >= MINUTE_MS) {
      return $localize`${Math.floor(diff / MINUTE_MS)}min`;
    }

    return $localize`Just now`;
  }
}
