/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { LogRecord } from '@core/models/log-record';
import { Participant } from '@core/models/participant';
import { extractLogParticipantId } from '@core/utils/log-attributes.util';

/**
 * Column schema definition for tabular log views.
 */
export const LOG_TABLE_COLUMNS = [
  { key: 'participant', label: $localize`Participant`, minWidth: 185, sticky: true },
  { key: 'timestamp', label: $localize`Date`, type: 'unix-timestamp', minWidth: 155 },
  { key: 'component', label: $localize`Component`, minWidth: 175 },
  { key: 'event', label: $localize`Event`, width: 260, minWidth: 150 },
  { key: 'origin', label: $localize`Origin`, minWidth: 145 },
  { key: 'ipAddress', label: $localize`IP Address`, minWidth: 175 },
] as const;

/**
 * Projects raw {@link LogRecord} entries into unformatted tabular rows with raw timestamps,
 * delegating locale-aware rendering to the table component.
 *
 * @param logs Filtered log entries to transform into table rows.
 * @param participantsById Lookup map resolving participant IDs to {@link Participant} records.
 * @returns Array of row objects keyed by column identifier.
 */
export function projectLogRecordsToRows(
  logs: readonly LogRecord[],
  participantsById: ReadonlyMap<number, Participant>,
) {
  return logs.map((log) => {
    const { attributes, ...record } = log;
    const participantId = extractLogParticipantId(attributes);
    const participant =
      participantId === null
        ? $localize`Unknown`
        : (participantsById.get(participantId)?.fullName ?? String(participantId));

    return { participant, ...record };
  });
}
