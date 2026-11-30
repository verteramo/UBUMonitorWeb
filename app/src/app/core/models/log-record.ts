/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/**
 * Activity log entry recorded by Moodle for a user interaction within a course.
 */
export type LogRecord = {
  timestamp: number;
  component: string;
  event: string;
  origin: string;
  ipAddress: string;
  attributes: {
    userId?: number;
    sectionId?: number;
    moduleId?: number;
  } & Record<string, unknown>;
};

/**
 * Activity log entry enriched with deterministic 32-bit FNV-1a identifiers
 * for component and component-event pairs.
 */
export type IndexedLogRecord = LogRecord & {
  componentId: number;
  eventId: number;
};

/**
 * Domain dimensions used to classify and aggregate course activity log records.
 */
export type MetricCategory = 'components' | 'events' | 'modules' | 'sections';

/**
 * Extracts the domain metric identifier from an {@link IndexedLogRecord} for the active category.
 *
 * @param record Indexed log record to inspect.
 * @param category Active metric category determining which attribute to read.
 * @returns Metric identifier for the given category, or `undefined` when absent.
 */
export function resolveLogMetricId(
  record: IndexedLogRecord,
  category: MetricCategory,
): number | undefined {
  switch (category) {
    case 'components':
      return record.componentId;
    case 'events':
      return record.eventId;
    case 'modules':
      return record.attributes.moduleId;
    case 'sections':
      return record.attributes.sectionId;
  }
}
