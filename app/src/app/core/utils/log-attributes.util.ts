/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { LogRecord } from '@core/models/log-record';

/**
 * Safely extracts finite numeric value from raw log attribute map.
 * Skips `null`, `undefined`, and empty-string entries before coercing candidate values
 * with `Number()` and validating finiteness via `Number.isFinite`.
 *
 * @param attributes Dynamic key-value map attached to {@link LogRecord}.
 * @param keys Candidate attribute keys checked in priority order.
 * @returns Parsed finite number, or `null` when missing or non-numeric.
 */
export function extractNumericAttribute(
  attributes: Record<string, unknown> | undefined,
  ...keys: readonly string[]
): number | null {
  if (!attributes) {
    return null;
  }

  for (const key of keys) {
    const raw = attributes[key];
    if (raw === null || raw === undefined || raw === '') {
      continue;
    }

    const parsed = typeof raw === 'number' ? raw : Number(raw);
    if (Number.isFinite(parsed)) {
      return parsed;
    }
  }

  return null;
}

/**
 * Extracts participant identifier from log record dynamic attributes.
 *
 * @param log Log record to inspect.
 * @returns Numeric user ID, or `null` if unavailable.
 */
export function extractLogUserId(log: LogRecord): number | null {
  return extractNumericAttribute(log.attributes, 'userId');
}

/**
 * Extracts course section identifier from log record dynamic attributes.
 *
 * @param log Log record to inspect.
 * @returns Numeric section ID, or `null` if unavailable.
 */
export function extractLogSectionId(log: LogRecord): number | null {
  return extractNumericAttribute(log.attributes, 'sectionId');
}

/**
 * Extracts course module identifier from log record dynamic attributes.
 *
 * @param log Log record to inspect.
 * @returns Numeric module ID, or `null` if unavailable.
 */
export function extractLogModuleId(log: LogRecord): number | null {
  return extractNumericAttribute(log.attributes, 'moduleId');
}

/**
 * Builds canonical composite lookup key for `(component, event)` pair.
 * Uses ASCII NUL (`\0`) separator to prevent collisions between arbitrary component and event strings.
 *
 * @param component Moodle component name.
 * @param event Moodle event name.
 * @returns Null-delimited composite key suitable for `Map` and `Set` lookups.
 */
export function toEventCompositeKey(component: string, event: string): string {
  return `${component}\0${event}`;
}
