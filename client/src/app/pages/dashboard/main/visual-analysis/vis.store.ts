/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject, LOCALE_ID } from '@angular/core';
import { IndexedLogEntry, MetricCategory, resolveLogMetricId } from '@core/models/log-entry';
import { Module } from '@core/models/module';
import { Participant } from '@core/models/participant';
import { Section } from '@core/models/section';
import { DatasetStore, LogComponent, LogEvent } from '@core/stores/dataset.store';
import { withStorage } from '@core/stores/features/storage.feature';
import { SessionStore } from '@core/stores/session.store';
import {
  patchState,
  signalStore,
  withComputed,
  withMethods,
  withProps,
  withState,
} from '@ngrx/signals';
import { MetricsStore } from '@pages/dashboard/sidenav/metrics/metrics.store';
import {
  ParticipantCohort,
  ParticipantsStore,
} from '@pages/dashboard/sidenav/participants/participants.store';
import { dateToBoundaryMs, secondsToMs, TimestampRange } from '@shared/utils/date.util';
import { hasMatchingLogs } from './queries/log.query';
import { SessionSplitMode } from './queries/session.query';
import { TimeGrouping } from './queries/time-axis';
import {
  ChartDisplayOptions,
  DEFAULT_CHART_DISPLAY_OPTIONS,
} from './visualizations/chart-canvas/chart-canvas.config';

/*********************************************************************
 * Types & Constants
 ********************************************************************/

/* Intermediate or complete user-selected timestamp range allowing open ends during picking. */
export type PartialTimestampRange = readonly [start: number | null, end: number | null];

/* View-specific display options extending base ECharts visual options. */
export type VisOptions = ChartDisplayOptions & {
  distributionAxis: 'element' | 'time';
  lineMode: 'cumulative' | 'mean-diff';
  scatterGroupBy: 'participant' | 'element';
  showFilteredCohort: boolean;
  showGroupCohorts: boolean;
};

/* Core reactive configuration state managed by VisualAnalysisStore. */
export type VisualAnalysisState = {
  dateRange: PartialTimestampRange | null;
  timeGrouping: TimeGrouping;
  maxScale: number | null;
  sessionTimeoutMinutes: number;
  sessionSplitMode: SessionSplitMode;
  options: VisOptions;
};

/* Read-only dataset slice exposed to visualization input builders. */
export type VisDataset = {
  entries: readonly IndexedLogEntry[];
  participantMap: ReadonlyMap<number, Participant>;
  componentMap: ReadonlyMap<number, LogComponent>;
  eventMap: ReadonlyMap<number, LogEvent>;
  sectionMap: ReadonlyMap<number, Section>;
  moduleMap: ReadonlyMap<number, Module>;
};

/* Immutable context supplied to visualization builders when hasData() is true. */
export type VisContext = {
  locale: string;
  dataset: VisDataset;
  category: MetricCategory;
  activeCategoryLabel: string;
  effectiveMetricIds: ReadonlySet<number>;
  metricLabelMap: ReadonlyMap<number, string>;
  highlightedMetricId: number | null;
  effectiveParticipantIds: ReadonlySet<number>;
  filteredParticipantIds: ReadonlySet<number>;
  comparisonCohorts: readonly ParticipantCohort[];
  universeParticipantIds: ReadonlySet<number>;
  highlightedParticipantId: number | null;
  effectiveRange: TimestampRange;
  timeGrouping: TimeGrouping;
  maxScale: number | null;
  sessionTimeoutMinutes: number;
  sessionSplitMode: SessionSplitMode;
  options: VisOptions;
};

/* Data-only context slice used to build visualization inputs without hover re-runs. */
export type VisQueryContext = Omit<VisContext, 'highlightedMetricId' | 'highlightedParticipantId'>;

/** Default visual and analytical display options for {@link VisualAnalysisStore}. */
export const DEFAULT_VIS_OPTIONS: VisOptions = {
  ...DEFAULT_CHART_DISPLAY_OPTIONS,
  distributionAxis: 'element',
  lineMode: 'cumulative',
  scatterGroupBy: 'participant',
  showFilteredCohort: true,
  showGroupCohorts: true,
};

/** Localized axis titles mapped by {@link MetricCategory}. */
const CATEGORY_AXIS_LABELS: Record<MetricCategory, string> = {
  components: $localize`Components`,
  events: $localize`Events`,
  sections: $localize`Sections`,
  modules: $localize`Modules`,
};

/** Default inactivity timeout in minutes for session segmentation. */
const DEFAULT_SESSION_TIMEOUT_MINUTES = 60;

/*********************************************************************
 * Store
 ********************************************************************/

/**
 * Scoped state store coordinating participant and metric selections, date range bounds
 * and setters, cohort definitions, hover highlighting, and visualization context projection.
 */
export const VisualAnalysisStore = signalStore(
  withProps(() => ({
    locale: inject(LOCALE_ID),
    sessionStore: inject(SessionStore),
    datasetStore: inject(DatasetStore),
    participantsStore: inject(ParticipantsStore),
    metricsStore: inject(MetricsStore),
  })),

  withState<VisualAnalysisState>(() => ({
    dateRange: null,
    timeGrouping: 'weekday',
    maxScale: null,
    sessionTimeoutMinutes: DEFAULT_SESSION_TIMEOUT_MINUTES,
    sessionSplitMode: 'inactivity',
    options: { ...DEFAULT_VIS_OPTIONS },
  })),

  withStorage<VisualAnalysisState>(sessionStorage, 'vis-analysis', { clearOnDestroy: true }),

  withComputed((store) => {
    const { datasetStore, metricsStore, participantsStore, sessionStore } = store;
    const logEntries = datasetStore.logEntries;
    const category = metricsStore.category;

    /** Active Moodle course identifier, or `null` when no course is loaded. */
    const courseId = computed<number | null>(() => sessionStore.course()?.id ?? null);

    /** Effective selected participant identifiers accounting for sidebar intersection scope. */
    const effectiveParticipantIds = computed(() => participantsStore.effectiveIdsSet());

    /** Participant identifiers matching the active sidebar search and facet filters. */
    const filteredParticipantIds = computed(() => participantsStore.filteredIdsSet());

    /** Ordered list of participant cohorts for comparative visualizations. */
    const comparisonCohorts = computed<readonly ParticipantCohort[]>(() =>
      participantsStore.cohorts(),
    );

    /** Union of all participant identifiers across every active comparison cohort. */
    const universeParticipantIds = computed<ReadonlySet<number>>(() =>
      participantsStore.universeIdsSet(),
    );

    /** Transiently highlighted participant identifier, or `null` when none is hovered. */
    const highlightedParticipantId = computed(() => participantsStore.highlightedId());

    /** Active metric collection store corresponding to the selected category tab. */
    const activeCollection = computed(() => metricsStore.collections[category()]);

    /** Effective selected metric identifiers for the active category. */
    const effectiveMetricIds = computed(() => activeCollection().effectiveIdsSet());

    /** Lookup map associating each metric identifier with its display label. */
    const metricLabelMap = computed(() => activeCollection().labelMap());

    /** Transiently highlighted metric identifier, or `null` when none is hovered. */
    const highlightedMetricId = computed(() => activeCollection().highlightedId());

    /** `true` when at least one participant and one metric are effectively selected. */
    const hasActiveSelection = computed(
      () => universeParticipantIds().size > 0 && effectiveMetricIds().size > 0,
    );

    /** `true` when `timeGrouping` aggregates cyclically (`'hour'` or `'weekday'`). */
    const isCyclicGrouping = computed<boolean>(() => {
      const grouping = store.timeGrouping();
      return grouping === 'hour' || grouping === 'weekday';
    });

    /** Full dataset chronological bounds in Unix ms, or `null` when no entries exist. */
    const datasetTimeBounds = computed<TimestampRange | null>(() => {
      const entries = logEntries();
      if (entries.length === 0) return null;

      const maxMs = secondsToMs(entries[0].timestamp);
      const minMs = secondsToMs(entries[entries.length - 1].timestamp);
      return minMs <= maxMs ? [minMs, maxMs] : [maxMs, minMs];
    });

    /**
     * Default reference date range in Unix ms following UBUMonitor manual rules:
     * - Start: course `startDateTs` configured in Moodle (falling back to earliest log entry or today).
     * - End: minimum of current timestamp and Moodle course `endDateTs` (when defined).
     */
    const defaultDateRange = computed<TimestampRange>(() => {
      const dataBounds = datasetTimeBounds();
      const course = sessionStore.course();
      const nowMs = Date.now();

      const rawStartMs =
        course?.startDateTs && course.startDateTs > 0
          ? secondsToMs(course.startDateTs)
          : (dataBounds?.[0] ?? nowMs);
      const startMs = dateToBoundaryMs(new Date(rawStartMs), 'start');

      const rawEndMs =
        course?.endDateTs && course.endDateTs > 0
          ? Math.min(nowMs, secondsToMs(course.endDateTs))
          : nowMs;
      const endMs = dateToBoundaryMs(new Date(Math.max(rawEndMs, startMs)), 'end');

      return [startMs, endMs];
    });

    /**
     * Chronological bounds in Unix ms of entries matching the active participant universe
     * and selected metrics, used to constrain picker bounds.
     */
    const selectedEntriesTimeBounds = computed<TimestampRange | null>(() => {
      const entries = logEntries();
      if (entries.length === 0 || !hasActiveSelection()) return null;

      const participantIds = universeParticipantIds();
      const metricIds = effectiveMetricIds();
      const activeCategory = category();

      let maxMs = -Infinity;
      let minMs = Infinity;

      for (let index = 0; index < entries.length; index++) {
        const entry = entries[index];
        const participantId = entry.attributes.userId;
        if (participantId === undefined || !participantIds.has(participantId)) {
          continue;
        }

        const metricId = resolveLogMetricId(entry, activeCategory);
        if (metricId !== undefined && metricIds.has(metricId)) {
          maxMs = secondsToMs(entry.timestamp);
          break;
        }
      }

      if (!Number.isFinite(maxMs)) return null;

      for (let index = entries.length - 1; index >= 0; index--) {
        const entry = entries[index];
        const participantId = entry.attributes.userId;
        if (participantId === undefined || !participantIds.has(participantId)) {
          continue;
        }

        const metricId = resolveLogMetricId(entry, activeCategory);
        if (metricId !== undefined && metricIds.has(metricId)) {
          minMs = secondsToMs(entry.timestamp);
          break;
        }
      }

      return minMs <= maxMs ? [minMs, maxMs] : [maxMs, minMs];
    });

    /** Whether any entries match the active participant universe and metrics (ignoring date filter). */
    const hasSelectionData = computed(() => selectedEntriesTimeBounds() !== null);

    /** Time bounds derived from matching entries, falling back to dataset bounds or default range. */
    const activeTimeBounds = computed<TimestampRange>(
      () => selectedEntriesTimeBounds() ?? datasetTimeBounds() ?? defaultDateRange(),
    );

    /** Explicit user date range resolved to complete bounds, falling back to {@link activeTimeBounds}. */
    const activeDateRange = computed<TimestampRange>(() => {
      const bounds = activeTimeBounds();
      const explicit = store.dateRange();
      if (!explicit) return bounds;

      return [explicit[0] ?? bounds[0], explicit[1] ?? bounds[1]];
    });

    /** Resolved timestamp range `[startMs, endMs]` clamped to {@link activeTimeBounds}. */
    const effectiveRange = computed<TimestampRange>(() => {
      const bounds = activeTimeBounds();
      const explicit = store.dateRange();

      if (!explicit) {
        return bounds;
      }

      const resolvedStart = explicit[0] ?? bounds[0];
      const resolvedEnd = explicit[1] ?? bounds[1];
      const startMs = Math.max(resolvedStart, bounds[0]);
      const endMs = Math.min(resolvedEnd, bounds[1]);
      return startMs <= endMs ? [startMs, endMs] : [resolvedStart, resolvedEnd];
    });

    /** Earliest selectable `Date` bound for the date-range picker. */
    const minDate = computed<Date>(() => {
      const dataMin = datasetTimeBounds()?.[0];
      const defaultMin = defaultDateRange()[0];
      const ms = dataMin !== undefined ? Math.min(dataMin, defaultMin) : defaultMin;
      return new Date(ms);
    });

    /** Latest selectable `Date` bound for the date-range picker. */
    const maxDate = computed<Date>(() => {
      const dataMax = datasetTimeBounds()?.[1];
      const defaultMax = defaultDateRange()[1];
      const ms = dataMax !== undefined ? Math.max(dataMax, defaultMax) : defaultMax;
      return new Date(ms);
    });

    /** Current start `Date` displayed in the date-range picker, or `null` when unset. */
    const startDate = computed<Date | null>(() => {
      const startMs = store.dateRange()?.[0];
      return startMs !== null && startMs !== undefined ? new Date(startMs) : null;
    });

    /** Current end `Date` displayed in the date-range picker, or `null` when unset. */
    const endDate = computed<Date | null>(() => {
      const endMs = store.dateRange()?.[1];
      return endMs !== null && endMs !== undefined ? new Date(endMs) : null;
    });

    /** Read-only snapshot of dataset maps and log entries passed to visualization builders. */
    const visualizationDataset = computed<VisDataset>(() => ({
      entries: logEntries(),
      participantMap: datasetStore.participantMap(),
      componentMap: datasetStore.componentMap(),
      eventMap: datasetStore.eventMap(),
      sectionMap: datasetStore.sectionMap(),
      moduleMap: datasetStore.moduleMap(),
    }));

    /** Localized axis label for the active metric category. */
    const activeCategoryLabel = computed(() => CATEGORY_AXIS_LABELS[category()]);

    /** `true` when at least one log entry exists within `effectiveRange` for the active selection. */
    const hasData = computed(() => {
      if (!hasActiveSelection()) return false;

      return hasMatchingLogs(logEntries(), {
        participantIds: universeParticipantIds(),
        metricCategory: category(),
        metricIds: effectiveMetricIds(),
        timestampRange: effectiveRange(),
      });
    });

    /** Data-only context slice excluding transient hover state so queries do not re-run on hover. */
    const queryContext = computed<VisQueryContext>(() => ({
      locale: store.locale,
      dataset: visualizationDataset(),
      category: category(),
      activeCategoryLabel: activeCategoryLabel(),
      effectiveMetricIds: effectiveMetricIds(),
      metricLabelMap: metricLabelMap(),
      effectiveParticipantIds: effectiveParticipantIds(),
      filteredParticipantIds: filteredParticipantIds(),
      comparisonCohorts: comparisonCohorts(),
      universeParticipantIds: universeParticipantIds(),
      effectiveRange: effectiveRange(),
      timeGrouping: store.timeGrouping(),
      maxScale: store.maxScale(),
      sessionTimeoutMinutes: store.sessionTimeoutMinutes(),
      sessionSplitMode: store.sessionSplitMode(),
      options: store.options(),
    }));

    /** Aggregated immutable context passed to chart and table visualization builders. */
    const context = computed<VisContext>(() => ({
      ...queryContext(),
      highlightedMetricId: highlightedMetricId(),
      highlightedParticipantId: highlightedParticipantId(),
    }));

    return {
      courseId,
      effectiveParticipantIds,
      filteredParticipantIds,
      comparisonCohorts,
      universeParticipantIds,
      highlightedParticipantId,
      effectiveMetricIds,
      metricLabelMap,
      highlightedMetricId,
      hasActiveSelection,
      isCyclicGrouping,
      datasetTimeBounds,
      defaultDateRange,
      selectedEntriesTimeBounds,
      hasSelectionData,
      activeTimeBounds,
      activeDateRange,
      effectiveRange,
      minDate,
      maxDate,
      startDate,
      endDate,
      visualizationDataset,
      activeCategoryLabel,
      hasData,
      queryContext,
      context,
    };
  }),

  withMethods((store) => ({
    /**
     * Updates the transiently highlighted metric identifier in the active metric collection store.
     *
     * @param id Metric identifier to highlight, or `null` to clear.
     */
    setHighlightedMetricId(id: number | null): void {
      store.metricsStore.collections[store.metricsStore.category()].setHighlightedId(id);
    },

    /**
     * Updates the transiently highlighted participant identifier in {@link ParticipantsStore}.
     *
     * @param id Participant identifier to highlight, or `null` to clear.
     */
    setHighlightedParticipantId(id: number | null): void {
      store.participantsStore.setHighlightedId(id);
    },

    /**
     * Sets the explicit user-selected timestamp range (in Unix ms), or resets to defaults when `null`.
     *
     * @param dateRange Complete or partial timestamp bounds tuple `[startMs, endMs]`, or `null`.
     */
    setDateRange(dateRange: PartialTimestampRange | null): void {
      patchState(store, { dateRange });
    },

    /**
     * Updates the start boundary of the active date range, snapping to start-of-day ms.
     * Leaves the end boundary `null` while the user is still selecting a range.
     *
     * @param date Selected start `Date`, or `null` to clear the range.
     */
    setStartDate(date: Date | null): void {
      if (!date) {
        patchState(store, { dateRange: null });
        return;
      }

      const startMs = dateToBoundaryMs(date, 'start');
      patchState(store, { dateRange: [startMs, null] });
    },

    /**
     * Updates the end boundary of the active date range, snapping to end-of-day ms.
     * Ignores `null` so intermediate picker events do not clear an in-progress start selection.
     *
     * @param date Selected end `Date`, or `null`.
     */
    setEndDate(date: Date | null): void {
      if (!date) return;

      const current = store.dateRange();
      const endMs = dateToBoundaryMs(date, 'end');
      const startMs = current?.[0] ?? store.activeTimeBounds()[0];
      const resolvedStartMs = startMs <= endMs ? startMs : dateToBoundaryMs(date, 'start');
      patchState(store, { dateRange: [resolvedStartMs, endMs] });
    },

    /**
     * Sets the temporal aggregation granularity for time-based charts.
     *
     * @param timeGrouping Target {@link TimeGrouping} mode.
     */
    setTimeGrouping(timeGrouping: TimeGrouping): void {
      patchState(store, { timeGrouping });
    },

    /**
     * Sets an explicit upper numeric bound for chart Y-axes, or `null` for automatic scaling.
     *
     * @param maxScale Upper axis scale limit, or `null`.
     */
    setMaxScale(maxScale: number | null): void {
      patchState(store, { maxScale });
    },

    /**
     * Sets the inactivity timeout in minutes (clamped to at least 1 minute) used to split sessions.
     *
     * @param sessionTimeoutMinutes Inactivity duration threshold in minutes.
     */
    setSessionTimeoutMinutes(sessionTimeoutMinutes: number): void {
      patchState(store, { sessionTimeoutMinutes: Math.max(1, sessionTimeoutMinutes) });
    },

    /**
     * Sets the strategy used to segment user sessions.
     *
     * @param sessionSplitMode Target {@link SessionSplitMode}.
     */
    setSessionSplitMode(sessionSplitMode: SessionSplitMode): void {
      patchState(store, { sessionSplitMode });
    },

    /**
     * Merges base ECharts display options into the active visualization options.
     *
     * @param displayOptions Partial {@link ChartDisplayOptions} values to apply.
     */
    setDisplayOptions(displayOptions: ChartDisplayOptions): void {
      patchState(store, { options: { ...store.options(), ...displayOptions } });
    },

    /**
     * Resets base ECharts display options back to {@link DEFAULT_CHART_DISPLAY_OPTIONS}.
     */
    resetDisplayOptions(): void {
      patchState(store, { options: { ...store.options(), ...DEFAULT_CHART_DISPLAY_OPTIONS } });
    },

    /**
     * Merges partial view-specific options into the active {@link VisOptions}.
     *
     * @param partialOptions Partial {@link VisOptions} values to update.
     */
    patchOptions(partialOptions: Partial<VisOptions>): void {
      patchState(store, { options: { ...store.options(), ...partialOptions } });
    },

    /**
     * Resets all visualization options and `maxScale` back to their default values.
     */
    resetOptions(): void {
      patchState(store, {
        options: { ...DEFAULT_VIS_OPTIONS },
        maxScale: null,
      });
    },
  })),
);
