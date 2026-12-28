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
import { MetricComponentsStore } from './tabs/metric-components.component';
import { MetricEventsStore } from './tabs/metric-events.component';
import { MetricModulesStore } from './tabs/metric-modules.component';
import { MetricSectionsStore } from './tabs/metric-sections.component';

export const METRICS_CATEGORIES = [
  { id: 'components', icon: 'extension', label: $localize`:@@common.components:Components` },
  { id: 'events', icon: 'bolt', label: $localize`:@@common.events:Events` },
  { id: 'sections', icon: 'view_stream', label: $localize`:@@common.sections:Sections` },
  { id: 'modules', icon: 'widgets', label: $localize`:@@common.modules:Modules` },
] as const;

export type MetricsCategory = (typeof METRICS_CATEGORIES)[number]['id'];

/**
 * Orchestrator store coordinating the active metrics category tab and exposing
 * unified selection sets across all metric collection stores.
 */
export const MetricsStore = signalStore(
  withState({
    category: 'components' as MetricsCategory,
  }),

  withProps(() => ({
    collections: {
      components: inject(MetricComponentsStore),
      events: inject(MetricEventsStore),
      sections: inject(MetricSectionsStore),
      modules: inject(MetricModulesStore),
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

  withStorage(sessionStorage, 'metrics', { clearOnDestroy: true }),
);
