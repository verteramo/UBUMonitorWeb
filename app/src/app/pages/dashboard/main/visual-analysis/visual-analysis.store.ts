/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject } from '@angular/core';
import { LogRecord } from '@core/models/log-record';
import { Participant } from '@core/models/participant';
import { DatasetStore } from '@core/stores/dataset.store';
import { extractLogParticipantId, toEventCompositeKey } from '@core/utils/log-attributes.util';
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
  aggregateParticipantMetricMatrix,
  ParticipantCohort,
  ParticipantMetricMatrix,
  resolveLogMetricId,
} from './visual-analysis.aggregation';
import {
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
} from './visualizations/echarts/chart.config';

/** Resolved domain context supplied to visualization projection callbacks when active data exists. */
export type VisualProjectionContext = {
  readonly filteredLogs: readonly LogRecord[];
  readonly participantsById: ReadonlyMap<number, Participant>;
  readonly effectiveParticipantIds: ReadonlySet<number>;
  readonly comparisonCohorts: readonly ParticipantCohort[];
  readonly participantMetricMatrix: ParticipantMetricMatrix;
  readonly activeCategoryLabel: string;
  readonly displayOptions: ChartDisplayOptions;
};

/** Function signature passed to visualization input builders to project domain data safely. */
export type VisualProjector = <T>(
  projector: (ctx: VisualProjectionContext) => T,
  emptyValue: T,
) => T;

/**
 * Central state store coordinating participant and metric selections, filtered logs,
 * cohort definitions, aggregated matrices, and safe data projection for visualizations.
 */
export const VisualAnalysisStore = signalStore(
  { providedIn: 'root' },
  withProps(() => ({
    datasetStore: inject(DatasetStore),
    metricsStore: inject(MetricsStore),
    participantsStore: inject(ParticipantsStore),
  })),
  withState<{ displayOptions: ChartDisplayOptions }>(() => ({
    displayOptions: { ...DEFAULT_CHART_DISPLAY_OPTIONS },
  })),
  withComputed(({ datasetStore, metricsStore, participantsStore }) => {
    /** Active set of participant IDs after applying selection and filter rules. */
    const effectiveParticipantIds = computed<ReadonlySet<number>>(() =>
      participantsStore.effectiveIdsSet(),
    );

    /** Active set of metric IDs for the currently selected metrics category. */
    const effectiveMetricIds = computed<ReadonlySet<MetricId>>(() => {
      const category = metricsStore.category();
      return metricsStore.collections[category].effectiveIdsSet();
    });

    /** Whether both participant and metric selections have at least one active item. */
    const hasActiveSelection = computed(
      () => effectiveParticipantIds().size > 0 && effectiveMetricIds().size > 0,
    );

    /** Lookup map from composite `(component, event)` keys to event IDs. */
    const eventIdByKey = computed<ReadonlyMap<string, number>>(() => {
      const map = new Map<string, number>();
      for (const [id, item] of datasetStore.eventsById()) {
        map.set(toEventCompositeKey(item.component, item.event), id);
      }
      return map;
    });

    /** Log records matching active participants and active metrics in the current category. */
    const filteredLogs = computed<readonly LogRecord[]>(() => {
      if (!hasActiveSelection()) {
        return [];
      }

      const participantIds = effectiveParticipantIds();
      const category = metricsStore.category();
      const metricIds = effectiveMetricIds();
      const eventLookup = eventIdByKey();

      return datasetStore.logEntries().filter((log) => {
        const logParticipantId = extractLogParticipantId(log.attributes);
        if (logParticipantId === null || !participantIds.has(logParticipantId)) {
          return false;
        }

        const metricId = resolveLogMetricId(log, category, eventLookup);
        return metricId !== null && metricIds.has(metricId);
      });
    });

    /** Whether an active selection exists and yields at least one matching log entry. */
    const hasData = computed(() => hasActiveSelection() && filteredLogs().length > 0);

    /** Localized label for the active metrics category axis. */
    const activeCategoryLabel = computed<string>(() =>
      getCategoryAxisLabel(metricsStore.category()),
    );

    /** Cohorts used for comparative projections (effective vs. filtered participants). */
    const comparisonCohorts = computed<readonly ParticipantCohort[]>(() => [
      {
        id: 'effective-participants',
        name: $localize`Effective participants`,
        participantIds: participantsStore.effectiveIdsSet(),
      },
      {
        id: 'filtered-participants',
        name: $localize`Filtered participants`,
        participantIds: participantsStore.filteredIdsSet(),
      },
    ]);

    /** Union of participant IDs across all comparison cohorts. */
    const universeParticipantIds = computed<ReadonlySet<number>>(() => {
      const ids = new Set<number>();
      for (const cohort of comparisonCohorts()) {
        for (const id of cohort.participantIds) {
          ids.add(id);
        }
      }
      return ids;
    });

    /** Aggregated participant-by-metric count matrix across the comparison universe. */
    const participantMetricMatrix = computed<ParticipantMetricMatrix>(() => {
      const category = metricsStore.category();
      if (!hasData()) {
        return {
          participantIds: [],
          metricIds: [],
          metricLabels: [],
          countsByParticipant: new Map(),
        };
      }

      return aggregateParticipantMetricMatrix(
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

    return {
      effectiveParticipantIds,
      effectiveMetricIds,
      hasActiveSelection,
      hasData,
      filteredLogs,
      comparisonCohorts,
      participantMetricMatrix,
      activeCategoryLabel,
    };
  }),
  withMethods((store) => ({
    /** Updates chart display options in state. */
    setDisplayOptions(displayOptions: ChartDisplayOptions): void {
      patchState(store, { displayOptions });
    },
    /** Resets chart display options to their default values. */
    resetDisplayOptions(): void {
      patchState(store, { displayOptions: { ...DEFAULT_CHART_DISPLAY_OPTIONS } });
    },
    /**
     * Evaluates a visualization projection callback against the active domain context,
     * short-circuiting with `emptyValue` whenever no matching data is available.
     *
     * @param projector Projection function receiving destructured domain signals.
     * @param emptyValue Fallback value returned when {@link hasData} is `false`.
     * @returns Projected visualization input or `emptyValue`.
     */
    project<T>(projector: (ctx: VisualProjectionContext) => T, emptyValue: T): T {
      if (!store.hasData()) {
        return emptyValue;
      }

      const context: VisualProjectionContext = {
        filteredLogs: store.filteredLogs(),
        participantsById: store.datasetStore.participantsById(),
        effectiveParticipantIds: store.effectiveParticipantIds(),
        comparisonCohorts: store.comparisonCohorts(),
        get participantMetricMatrix(): ParticipantMetricMatrix {
          return store.participantMetricMatrix();
        },
        activeCategoryLabel: store.activeCategoryLabel(),
        displayOptions: store.displayOptions(),
      };

      return projector(context);
    },
  })),
);

/**
 * Maps a {@link MetricsCategory} to its localized category label.
 *
 * @param category Metrics category identifier.
 * @returns Localized display label for the category.
 */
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
