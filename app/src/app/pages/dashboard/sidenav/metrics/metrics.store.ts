/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed, inject } from '@angular/core';
import { withStorage } from '@core/stores/features/storage.feature';
import {
    patchState,
    signalStore,
    withComputed,
    withMethods,
    withProps,
    withState,
} from '@ngrx/signals';
import { ActivitiesStore } from '@pages/dashboard/sidenav/metrics/tabs/activities-metric.component';
import { ComponentsStore } from '@pages/dashboard/sidenav/metrics/tabs/components-metric.component';
import { EventsStore } from '@pages/dashboard/sidenav/metrics/tabs/events-metric.component';
import { GradesStore } from '@pages/dashboard/sidenav/metrics/tabs/grades-metric.component';
import { ModulesStore } from '@pages/dashboard/sidenav/metrics/tabs/modules-metric.component';
import { SectionsStore } from '@pages/dashboard/sidenav/metrics/tabs/sections-metric.component';

export type MetricId = number | string;

export const METRICS_CATEGORIES = [
  { id: 'components', icon: 'extension', label: $localize`Components`, hasFilters: false },
  { id: 'events', icon: 'bolt', label: $localize`Events`, hasFilters: false },
  { id: 'sections', icon: 'view_stream', label: $localize`Sections`, hasFilters: true },
  { id: 'modules', icon: 'widgets', label: $localize`Modules`, hasFilters: true },
  { id: 'grades', icon: 'grading', label: $localize`Grades`, hasFilters: true },
  { id: 'activities', icon: 'task_alt', label: $localize`Activities`, hasFilters: true },
] as const;

export type MetricsCategory = (typeof METRICS_CATEGORIES)[number]['id'];

/**
 * Orchestrator store coordinating the active metrics category tab and exposing
 * unified selection sets across all metric collection stores.
 */
export const MetricsStore = signalStore(
  { providedIn: 'root' },

  withState({
    category: 'components' as MetricsCategory,
  }),

  withProps(() => ({
    collections: {
      components: inject(ComponentsStore),
      events: inject(EventsStore),
      sections: inject(SectionsStore),
      modules: inject(ModulesStore),
      grades: inject(GradesStore),
      activities: inject(ActivitiesStore),
    },
  })),

  withComputed(({ category, collections }) => ({
    currentCategory: computed(
      () => METRICS_CATEGORIES.find((cat) => cat.id === category()) ?? METRICS_CATEGORIES[0],
    ),
    selectionSets: computed<Record<MetricsCategory, Set<MetricId>>>(() => ({
      components: collections.components.selectedIdsSet(),
      events: collections.events.selectedIdsSet(),
      sections: collections.sections.selectedIdsSet(),
      modules: collections.modules.selectedIdsSet(),
      grades: collections.grades.selectedIdsSet(),
      activities: collections.activities.selectedIdsSet(),
    })),
    hasAnySelection: computed(() =>
      Object.values(collections).some((col) => col.selectedIds().length > 0),
    ),
  })),

  withMethods((store) => ({
    setCategory(category: MetricsCategory): void {
      if (store.category() !== category) {
        patchState(store, { category });
      }
    },

    clearAllSelections(): void {
      Object.values(store.collections).forEach((col) => col.clearSelection());
    },
  })),

  withStorage(sessionStorage, 'metrics:active-tab'),
);
