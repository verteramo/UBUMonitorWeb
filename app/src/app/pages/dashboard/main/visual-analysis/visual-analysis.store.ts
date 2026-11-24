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
  aggregateUserMetricMatrix,
  resolveLogMetricId,
  UserCohort,
  UserMetricMatrix,
} from './data/data.aggregation';
import {
  LOG_TABLE_COLUMNS,
  LogTableRow,
  projectLogsToTabularDataset,
  projectMatrixToCohortTable,
  projectMatrixToDistributionDataset,
  projectMatrixToUserTable,
} from './data/data.projection';
import { EChartsDistributionDataset, EChartsTableDataset, TabularDataset } from './data/data.types';
import {
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
} from './visualizations/echarts/chart.config';

export const VisualAnalysisStore = signalStore(
  { providedIn: 'root' },
  withProps(() => ({
    locale: inject(LOCALE_ID),
    datasetStore: inject(DatasetStore),
    metricsStore: inject(MetricsStore),
    participantsStore: inject(ParticipantsStore),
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
    const effectiveParticipantIds = computed<ReadonlySet<number>>(() =>
      participantsStore.intersectedIdsSet(),
    );

    const effectiveMetricIds = computed<ReadonlySet<MetricId>>(() => {
      const category = metricsStore.category();
      return metricsStore.collections[category].intersectedIdsSet();
    });

    const hasActiveSelection = computed(
      () => effectiveParticipantIds().size > 0 && effectiveMetricIds().size > 0,
    );

    const eventIdByKey = computed<ReadonlyMap<string, number>>(() => {
      const map = new Map<string, number>();
      for (const [id, item] of datasetStore.eventsById()) {
        map.set(toEventCompositeKey(item.component, item.event), id);
      }
      return map;
    });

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

    const hasData = computed(() => hasActiveSelection() && filteredLogs().length > 0);

    const participantNameById = computed<ReadonlyMap<number, string>>(() => {
      const map = new Map<number, string>();
      for (const [id, participant] of datasetStore.participantsById()) {
        map.set(id, participant.fullName);
      }
      return map;
    });

    const activeCategoryLabel = computed<string>(() =>
      getCategoryAxisLabel(metricsStore.category()),
    );

    const comparisonCohorts = computed<readonly UserCohort[]>(() => [
      {
        id: 'selected-users',
        name: $localize`Selected users`,
        userIds: effectiveParticipantIds(),
      },
      {
        id: 'filtered-users',
        name: $localize`Filtered users`,
        userIds: participantsStore.filteredIdsSet(),
      },
    ]);

    const universeParticipantIds = computed<ReadonlySet<number>>(() => {
      const ids = new Set<number>();
      for (const cohort of comparisonCohorts()) {
        for (const id of cohort.userIds) {
          ids.add(id);
        }
      }
      return ids;
    });

    const userMetricMatrix = computed<UserMetricMatrix>(() => {
      const category = metricsStore.category();
      if (!hasData()) {
        return { userIds: [], metricIds: [], metricLabels: [], countsByUser: new Map() };
      }

      return aggregateUserMetricMatrix(
        {
          logs: datasetStore.logEntries(),
          category,
          metricIds: effectiveMetricIds(),
          metricLabelById: metricsStore.collections[category].labelsById(),
          eventIdByKey: eventIdByKey(),
        },
        universeParticipantIds(),
      );
    });

    const tabularDataset = computed<TabularDataset<LogTableRow>>(() =>
      hasData()
        ? projectLogsToTabularDataset(filteredLogs(), participantNameById(), locale)
        : { columns: [...LOG_TABLE_COLUMNS], rows: [] },
    );

    const userCategoricalDataset = computed<EChartsTableDataset>(() =>
      hasData()
        ? projectMatrixToUserTable(
            userMetricMatrix(),
            effectiveParticipantIds(),
            participantNameById(),
          )
        : { dimensions: [], seriesNames: [], source: [] },
    );

    const cohortCategoricalDataset = computed<EChartsTableDataset>(() =>
      hasData()
        ? projectMatrixToCohortTable(userMetricMatrix(), comparisonCohorts())
        : { dimensions: [], seriesNames: [], source: [] },
    );

    const distributionDataset = computed<EChartsDistributionDataset>(() =>
      projectMatrixToDistributionDataset(
        hasData()
          ? userMetricMatrix()
          : { userIds: [], metricIds: [], metricLabels: [], countsByUser: new Map() },
        effectiveParticipantIds(),
        participantNameById(),
      ),
    );

    return {
      effectiveParticipantIds,
      effectiveMetricIds,
      hasActiveSelection,
      hasData,
      filteredLogs,
      activeCategoryLabel,
      tabularDataset,
      userCategoricalDataset,
      cohortCategoricalDataset,
      distributionDataset,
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
