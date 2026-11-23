/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, LOCALE_ID } from '@angular/core';
import { LogRecord } from '@core/models/log-record';
import { DatasetStore } from '@core/stores/dataset.store';
import { extractLogUserId, toEventCompositeKey } from '@core/utils/log-attributes.util';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import {
  MetricId,
  MetricsCategory,
  MetricsStore,
} from '@pages/dashboard/sidenav/metrics/metrics.store';
import { ParticipantsStore } from '@pages/dashboard/sidenav/participants/participants.store';
import {
  LOG_TABLE_COLUMNS,
  LogTableRow,
  projectLogsToCategoricalDataset,
  projectLogsToCohortComparisonDataset,
  projectLogsToTableRows,
  resolveLogMetricId,
} from './projectors/logs.projector';
import {
  CategoricalSeriesDataset,
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
} from './visualizations/echarts/chart.config';

/**
 * SignalStore deriving effective selections, display preferences, and projected datasets
 * from `ParticipantsStore` and `MetricsStore` for the visual analysis workspace.
 */
export const VisualAnalysisStore = signalStore(
  { providedIn: 'root' },
  withProps(() => ({
    locale: inject(LOCALE_ID),
    datasetStore: inject(DatasetStore),
    metricsStore: inject(MetricsStore),
    participantsStore: inject(ParticipantsStore),
    tableColumns: LOG_TABLE_COLUMNS,
  })),
  withState<{ displayOptions: ChartDisplayOptions }>(() => ({
    displayOptions: { ...DEFAULT_CHART_DISPLAY_OPTIONS },
  })),
  withMethods((store) => ({
    setDisplayOptions(displayOptions: ChartDisplayOptions): void {
      patchState(store, { displayOptions });
    },
    resetDisplayOptions(): void {
      patchState(store, { displayOptions: { ...DEFAULT_CHART_DISPLAY_OPTIONS } });
    },
  })),
  withComputed(({ locale, datasetStore, metricsStore, participantsStore }) => {
    /** Effective participant IDs resolved by `ParticipantsStore` (honoring its intersection scope). */
    const effectiveParticipantIds = computed<ReadonlySet<number>>(() =>
      participantsStore.intersectedIdsSet(),
    );

    /** Effective metric IDs resolved by the active collection in `MetricsStore`. */
    const effectiveMetricIds = computed<ReadonlySet<MetricId>>(() => {
      const category = metricsStore.category();
      return metricsStore.collections[category].intersectedIdsSet();
    });

    /** Whether both participants and metrics have at least one effective item selected. */
    const hasActiveSelection = computed(
      () => effectiveParticipantIds().size > 0 && effectiveMetricIds().size > 0,
    );

    /** Lookup mapping `(component\0event)` composite keys to numeric event IDs. */
    const eventIdByKey = computed<ReadonlyMap<string, number>>(() => {
      const map = new Map<string, number>();
      for (const [id, item] of datasetStore.eventsById()) {
        map.set(toEventCompositeKey(item.component, item.event), id);
      }
      return map;
    });

    /** Log entries matching the effective participant and metric selection. */
    const filteredLogs = computed<readonly LogRecord[]>(() => {
      if (!hasActiveSelection()) {
        return [];
      }

      const userIds = effectiveParticipantIds();
      const category = metricsStore.category();
      const selectedMetricIds = effectiveMetricIds();
      const eventLookup = eventIdByKey();

      return datasetStore.logEntries().filter((log) => {
        const logUserId = extractLogUserId(log);
        if (logUserId === null || !userIds.has(logUserId)) {
          return false;
        }

        const metricId = resolveLogMetricId(log, category, eventLookup);
        return metricId !== null && selectedMetricIds.has(metricId);
      });
    });

    /** Whether valid records exist to render visualizations for the current selection. */
    const hasData = computed(() => hasActiveSelection() && filteredLogs().length > 0);

    /** Lookup map resolving participant IDs to formatted full names. */
    const participantNameById = computed<ReadonlyMap<number, string>>(() => {
      const map = new Map<number, string>();
      for (const [id, participant] of datasetStore.participantsById()) {
        map.set(id, participant.fullName);
      }
      return map;
    });

    /** Localized label describing the active metric category axis. */
    const activeCategoryLabel = computed<string>(() =>
      getCategoryAxisLabel(metricsStore.category()),
    );

    /** Display-ready table rows projected from {@link filteredLogs}. */
    const tableRows = computed<readonly LogTableRow[]>(() =>
      hasData()
        ? projectLogsToTableRows(filteredLogs(), datasetStore.participantsById(), locale)
        : [],
    );

    /** Two-dimensional categorical dataset (`metrics × participants`) for participant-level series. */
    const categoricalDataset = computed<CategoricalSeriesDataset>(() => {
      if (!hasData()) {
        return { categories: [], series: [] };
      }

      const category = metricsStore.category();
      return projectLogsToCategoricalDataset({
        logs: filteredLogs(),
        category,
        participantIds: effectiveParticipantIds(),
        metricIds: effectiveMetricIds(),
        participantNameById: participantNameById(),
        metricLabelById: metricsStore.collections[category].labelsById(),
        eventIdByKey: eventIdByKey(),
      });
    });

    /** Two-series dataset comparing `Selected users` vs. `Filtered users` per metric. */
    const cohortComparisonDataset = computed<CategoricalSeriesDataset>(() => {
      if (!hasData()) {
        return { categories: [], series: [] };
      }

      const category = metricsStore.category();
      return projectLogsToCohortComparisonDataset({
        logs: datasetStore.logEntries(),
        category,
        selectedParticipantIds: effectiveParticipantIds(),
        filteredParticipantIds: participantsStore.filteredIdsSet(),
        metricIds: effectiveMetricIds(),
        metricLabelById: metricsStore.collections[category].labelsById(),
        eventIdByKey: eventIdByKey(),
      });
    });

    return {
      effectiveParticipantIds,
      effectiveMetricIds,
      hasActiveSelection,
      hasData,
      filteredLogs,
      tableRows,
      categoricalDataset,
      cohortComparisonDataset,
      activeCategoryLabel,
    };
  }),
);

function getCategoryAxisLabel(category: MetricsCategory): string {
  switch (category) {
    case 'components':
      return $localize`Components`;
    case 'events':
      return $localize`Events`;
    case 'sections':
      return $localize`Sections`;
    case 'modules':
      return $localize`Modules`;
    case 'grades':
      return $localize`Grades`;
    case 'activities':
      return $localize`Activities`;
  }
}
