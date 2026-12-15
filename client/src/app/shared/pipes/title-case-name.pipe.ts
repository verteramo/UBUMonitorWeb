/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { inject, LOCALE_ID, Pipe, PipeTransform } from '@angular/core';
import { formatProperName } from '@shared/utils/string.util';

/**
 * Pure pipe that formats uniform ALL-CAPS or all-lowercase personal names into smart title case
 * for display without mutating the underlying data models (`User`, `Participant`).
 *
 * Delegates capitalization rules to {@link formatProperName} using the active application
 * {@link LOCALE_ID}, preserving intentional mixed-case names (e.g., `'McDonald'`), hyphens,
 * apostrophes, and lowercase internal particles (`'de'`, `'del'`, `'la'`, `'los'`, etc.).
 *
 * @example
 * ```html
 * <span>{{ user.fullName | titleCaseName }}</span>
 * <span>{{ participant.fullName | titleCaseName }}</span>
 * ```
 */
@Pipe({
  name: 'titleCaseName',
  pure: true,
})
export class TitleCaseNamePipe implements PipeTransform {
  /** Active application BCP 47 locale identifier used for locale-aware case conversion. */
  private readonly locale = inject(LOCALE_ID);

  /**
   * Transforms a raw personal name string into smart title case.
   *
   * @param value Raw name string (`fullName`, `firstName`, `lastName`) or nullish value.
   * @returns Normalized name string for display, or an empty string when input is nullish or blank.
   */
  transform(value: string | null | undefined): string {
    return formatProperName(value, this.locale);
  }
}
