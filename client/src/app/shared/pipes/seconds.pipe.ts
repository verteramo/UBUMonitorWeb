/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';
import { formatTimestampMs, secondsToMs, TimestampFormat } from '@shared/utils/date.util';

/**
 * Formats a Unix timestamp expressed in seconds using {@link TimestampFormat}.
 */
@Pipe({
  name: 'seconds',
  standalone: true,
})
export class SecondsPipe implements PipeTransform {
  private readonly defaultLocale = inject(LOCALE_ID);

  /**
   * Transforms a Unix timestamp in seconds into a formatted string.
   *
   * @param value Unix timestamp in seconds, or `null`/`undefined`.
   * @param format Preset output format (`'datetime'` by default).
   * @param locale Optional BCP 47 locale override.
   * @returns Formatted date/time or relative time string.
   */
  transform(
    value: number | null | undefined,
    format: TimestampFormat = 'datetime',
    locale?: string,
  ): string {
    const timestampMs = value == null ? null : secondsToMs(value);
    return formatTimestampMs(timestampMs, locale ?? this.defaultLocale, format);
  }
}
