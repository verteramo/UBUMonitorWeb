/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Safely extracts finite numeric value from raw log attribute map.
 * Skips `null`, `undefined`, and empty-string entries before coercing candidate values
 * with `Number()` and validating finiteness via `Number.isFinite`.
 *
 * @param attributes Dynamic key-value map attached to a log record.
 * @param keys Candidate attribute keys checked in priority order.
 * @returns Parsed finite number, or `null` when missing or non-numeric.
 */
export function extractNumericAttribute(
  attributes: Record<string, unknown>,
  ...keys: readonly string[]
): number | null {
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
 * Extracts participant identifier from log dynamic attributes.
 *
 * @param attributes Dynamic key-value map attached to a log record.
 * @returns Numeric participant ID, or `null` if unavailable.
 */
export function extractLogParticipantId(attributes: Record<string, unknown>): number | null {
  return extractNumericAttribute(attributes, 'userId');
}

/**
 * Extracts course section identifier from log dynamic attributes.
 *
 * @param attributes Dynamic key-value map attached to a log record.
 * @returns Numeric section ID, or `null` if unavailable.
 */
export function extractLogSectionId(attributes: Record<string, unknown>): number | null {
  return extractNumericAttribute(attributes, 'sectionId');
}

/**
 * Extracts course module identifier from log dynamic attributes.
 *
 * @param attributes Dynamic key-value map attached to a log record.
 * @returns Numeric module ID, or `null` if unavailable.
 */
export function extractLogModuleId(attributes: Record<string, unknown>): number | null {
  return extractNumericAttribute(attributes, 'moduleId');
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
