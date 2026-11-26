/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { LOCALE_ID, Pipe, PipeTransform, inject } from '@angular/core';

/** Default formatting options for Unix timestamps when no custom options are provided. */
export const DEFAULT_UNIX_TIMESTAMP_OPTIONS: Intl.DateTimeFormatOptions = {
  dateStyle: 'medium',
  timeStyle: 'short',
};

/**
 * Formats a Unix timestamp (in seconds or milliseconds) using the given locale.
 *
 * @param timestamp Raw numeric or numeric-string timestamp value, or `null`/`undefined`.
 * @param locale Locale identifier (e.g. Angular `LOCALE_ID`).
 * @param options `Intl.DateTimeFormatOptions` controlling date and time representation.
 * @returns Locale-formatted date/time string, or `'-'` when empty or invalid.
 */
export function formatUnixTimestamp(
  timestamp: number | string | null | undefined,
  locale: string,
  options: Intl.DateTimeFormatOptions = DEFAULT_UNIX_TIMESTAMP_OPTIONS,
): string {
  if (timestamp === null || timestamp === undefined) {
    return '-';
  }

  const numeric =
    typeof timestamp === 'number'
      ? timestamp
      : typeof timestamp === 'string' && timestamp.trim() !== ''
        ? Number(timestamp)
        : Number.NaN;

  if (!Number.isFinite(numeric)) {
    return '-';
  }

  // Unix timestamps are typically in seconds; values >= 1e12 are treated as milliseconds.
  const ms = Math.abs(numeric) >= 1e12 ? numeric : numeric * 1000;
  const date = new Date(ms);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }

  return new Intl.DateTimeFormat(locale, options).format(date);
}

/**
 * Locale-aware standalone pipe that formats Unix timestamps (in seconds or milliseconds)
 * using Angular's injected `LOCALE_ID`.
 */
@Pipe({
  name: 'unixTimestamp',
  standalone: true,
})
export class UnixTimestampPipe implements PipeTransform {
  private readonly locale = inject(LOCALE_ID);

  /**
   * Transforms a Unix timestamp into a localized display string.
   *
   * @param value Unix timestamp in seconds or milliseconds.
   * @param options Optional `Intl.DateTimeFormatOptions` override.
   * @returns Formatted date/time string, or `'-'` when empty or invalid.
   */
  transform(
    value: number | string | null | undefined,
    options: Intl.DateTimeFormatOptions = DEFAULT_UNIX_TIMESTAMP_OPTIONS,
  ): string {
    return formatUnixTimestamp(value, this.locale, options);
  }
}
 