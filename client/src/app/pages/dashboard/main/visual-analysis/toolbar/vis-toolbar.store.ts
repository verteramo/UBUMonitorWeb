/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, linkedSignal } from '@angular/core';
import { MetricCategory } from '@core/models/log-record';
import { withStorage } from '@core/stores/features/storage.feature';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { VisualizationExportHandler } from '@shared/models/visualization-export.model';
import { TimeGrouping } from '../queries/time-axis';
import {
  resolveVisualizationCapabilities,
  VisCapabilities,
  VisDefinition,
  VisGroup,
  VisGroups,
  VisualizationRegistry,
} from '../vis.config';
import { DEFAULT_VIS_OPTIONS, VisOptions } from '../vis.store';

/**
 * Navigation group descriptor with resolved visualizations and active selection flag.
 */
export type VisToolbarGroup = {
  id: VisGroup;
  label: string;
  options: readonly VisDefinition[];
  isActive: boolean;
};

/**
 * Self-contained reactive state managed by {@link VisToolbarStore}.
 */
export type VisToolbarState = {
  courseId: number | string | null;
  category: MetricCategory;
  selectedVisualizationId: string;
  timeGrouping: TimeGrouping;
  startDate: Date | null;
  endDate: Date | null;
  minDate: Date | null;
  maxDate: Date | null;
  hasCustomDateRange: boolean;
  options: VisOptions;
  disabled: boolean;
  exportHandler: VisualizationExportHandler | null;
};

const CALENDAR_GROUPINGS: ReadonlySet<TimeGrouping> = new Set(['day', 'week', 'month']);

const FALLBACK_CAPABILITIES: VisCapabilities = {
  dateRange: true,
  timeGrouping: false,
  maxScale: false,
  sessionTimeout: false,
  filteredCohortToggle: false,
  groupCohortsToggle: false,
  horizontalOrientation: false,
};

/**
 * SignalStore managing visualization selection, grouped toolbar navigation,
 * capability flags, active export handlers, and date/grouping filter state.
 */
export const VisToolbarStore = signalStore(
  withState<VisToolbarState>(() => ({
    courseId: null,
    category: 'components',
    selectedVisualizationId: VisualizationRegistry[0]?.id ?? 'table',
    timeGrouping: 'weekday',
    startDate: null,
    endDate: null,
    minDate: null,
    maxDate: null,
    hasCustomDateRange: false,
    options: { ...DEFAULT_VIS_OPTIONS },
    disabled: false,
    exportHandler: null,
  })),

  withStorage<VisToolbarState>(sessionStorage, 'vis-toolbar', {
    clearOnDestroy: true,
    pick: ['selectedVisualizationId'],
  }),

  withComputed((store) => {
    /** Visualizations supported by the active metric category. */
    const availableVisualizations = computed<readonly VisDefinition[]>(() => {
      const activeCategory = store.category();
      return VisualizationRegistry.filter((vis) => vis.categories.includes(activeCategory));
    });

    /**
     * Resolved visualization identifier guaranteed to belong to {@link availableVisualizations},
     * falling back to the first supported visualization when {@link store.category} changes.
     */
    const selectedVisualization = linkedSignal<readonly VisDefinition[], string>({
      source: availableVisualizations,
      computation: (available, previous) => {
        const currentId = previous?.value ?? store.selectedVisualizationId();
        if (available.some((vis) => vis.id === currentId)) {
          return currentId;
        }
        return available[0]?.id ?? 'table';
      },
    });

    /** Metadata definition for the currently selected visualization. */
    const activeDefinition = computed<VisDefinition | undefined>(() => {
      const id = selectedVisualization();
      return availableVisualizations().find((vis) => vis.id === id);
    });

    /** Lowercase visualization identifier inferred from the active visualization definition. */
    const visualization = computed<string>(() => {
      const id = activeDefinition()?.id ?? selectedVisualization();
      return (id || 'export').toLowerCase();
    });

    /** Resolved toolbar capability flags for {@link activeDefinition} and current display options. */
    const activeCapabilities = computed<VisCapabilities>(() => {
      const definition = activeDefinition();
      if (!definition) return FALLBACK_CAPABILITIES;

      return resolveVisualizationCapabilities(definition, store.options());
    });

    /** Non-empty visualization groups ordered according to {@link VisGroups}. */
    const toolbarGroups = computed<readonly VisToolbarGroup[]>(() => {
      const currentId = selectedVisualization();
      const byGroup = new Map<VisGroup, VisDefinition[]>();

      for (const vis of availableVisualizations()) {
        const list = byGroup.get(vis.group);
        if (list) {
          list.push(vis);
        } else {
          byGroup.set(vis.group, [vis]);
        }
      }

      return VisGroups.flatMap((group) => {
        const options = byGroup.get(group.id);
        if (!options?.length) return [];

        return [
          {
            id: group.id,
            label: group.label,
            options,
            isActive: options.some((opt) => opt.id === currentId),
          },
        ];
      });
    });

    /** Whether the time-grouping selector chip is disabled. */
    const isTimeGroupingDisabled = computed<boolean>(
      () => store.disabled() || !activeCapabilities().timeGrouping,
    );

    /** Whether the date-range picker input is disabled. */
    const isDateRangeDisabled = computed<boolean>(() => {
      if (store.disabled()) return true;

      const caps = activeCapabilities();
      if (!caps.dateRange) return true;

      if (caps.timeGrouping && !CALENDAR_GROUPINGS.has(store.timeGrouping())) {
        return true;
      }

      return false;
    });

    /** Whether an active visualization export handler is currently registered. */
    const hasExportHandler = computed<boolean>(() => store.exportHandler() !== null);

    return {
      availableVisualizations,
      selectedVisualization,
      activeDefinition,
      visualization,
      activeCapabilities,
      toolbarGroups,
      isTimeGroupingDisabled,
      isDateRangeDisabled,
      hasExportHandler,
    };
  }),

  withMethods((store) => ({
    /**
     * Synchronizes external configuration inputs into the toolbar store.
     *
     * @param patch Partial {@link VisToolbarState} values supplied by the host component.
     */
    syncState(patch: Partial<VisToolbarState>): void {
      patchState(store, patch);
    },

    /**
     * Registers the active visualization's export and clipboard handlers.
     *
     * @param handler Export handler descriptor, or `null` to clear.
     */
    setExportHandler(handler: VisualizationExportHandler | null): void {
      patchState(store, { exportHandler: handler });
    },

    /**
     * Clears the registered export handler only if it still matches {@link handler},
     * preventing race conditions when switching rapidly between visualizations.
     *
     * @param handler Handler instance previously registered by the unmounting visualization.
     */
    clearExportHandler(handler: VisualizationExportHandler): void {
      if (store.exportHandler() === handler) {
        patchState(store, { exportHandler: null });
      }
    },

    /**
     * Selects a visualization by identifier when the toolbar is enabled.
     *
     * @param visualizationId Target visualization identifier.
     */
    selectVisualization(visualizationId: string): void {
      if (store.disabled()) return;
      patchState(store, { selectedVisualizationId: visualizationId });
      store.selectedVisualization.set(visualizationId);
    },

    /**
     * Toggles a temporal grouping option on or off (reverting to `'all'` when re-clicked).
     *
     * @param grouping Target non-`'all'` {@link TimeGrouping} mode.
     * @returns Resolved {@link TimeGrouping} value, or `undefined` if disabled.
     */
    toggleTimeGrouping(grouping: Exclude<TimeGrouping, 'all'>): TimeGrouping | undefined {
      if (store.isTimeGroupingDisabled()) return undefined;

      const next: TimeGrouping = store.timeGrouping() === grouping ? 'all' : grouping;
      patchState(store, { timeGrouping: next });
      return next;
    },

    /**
     * Updates the start date boundary in local toolbar state.
     *
     * @param startDate Selected start `Date`, or `null`.
     */
    setStartDate(startDate: Date | null): void {
      patchState(store, { startDate });
    },

    /**
     * Updates the end date boundary in local toolbar state.
     *
     * @param endDate Selected end `Date`, or `null`.
     */
    setEndDate(endDate: Date | null): void {
      patchState(store, { endDate });
    },

    /**
     * Clears the explicit date-range selection in local toolbar state.
     */
    clearDateRange(): void {
      patchState(store, { startDate: null, endDate: null, hasCustomDateRange: false });
    },
  })),
);
