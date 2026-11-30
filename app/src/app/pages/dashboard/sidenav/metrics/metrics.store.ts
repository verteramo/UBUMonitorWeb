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
import { ComponentsStore } from '@pages/dashboard/sidenav/metrics/tabs/components-metric.component';
import { EventsStore } from '@pages/dashboard/sidenav/metrics/tabs/events-metric.component';
import { ModulesStore } from '@pages/dashboard/sidenav/metrics/tabs/modules-metric.component';
import { SectionsStore } from '@pages/dashboard/sidenav/metrics/tabs/sections-metric.component';

export const METRICS_CATEGORIES = [
  { id: 'components', icon: 'extension', label: $localize`Components` },
  { id: 'events', icon: 'bolt', label: $localize`Events` },
  { id: 'sections', icon: 'view_stream', label: $localize`Sections` },
  { id: 'modules', icon: 'widgets', label: $localize`Modules` },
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
    },
  })),

  withComputed(({ category, collections }) => ({
    currentCategory: computed(
      () => METRICS_CATEGORIES.find((cat) => cat.id === category()) ?? METRICS_CATEGORIES[0],
    ),
    selectionSets: computed<Record<MetricsCategory, ReadonlySet<number>>>(() => ({
      components: collections.components.selectedIdsSet(),
      events: collections.events.selectedIdsSet(),
      sections: collections.sections.selectedIdsSet(),
      modules: collections.modules.selectedIdsSet(),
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
  })),

  withStorage(sessionStorage, 'metrics'),
);
