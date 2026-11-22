/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed } from '@angular/core';
import {
  patchState,
  signalStoreFeature,
  type,
  withComputed,
  withMethods,
  withState,
} from '@ngrx/signals';

/**
 * Signal store feature adding tab navigation state, active index tracking, and tab selection methods.
 *
 * @template T Union type of tab identifiers.
 * @param tabs Ordered list of available tab identifiers (defaults active tab to first element).
 * @returns Signal store feature with `tab` state, `tabIndex` computed signal, and `setTabIndex` method.
 */
export function withTabs<T extends string>(...tabs: readonly T[]) {
  return signalStoreFeature(
    withState<{ tab: T }>({ tab: tabs[0] }),
    withComputed(({ tab }) => ({
      /** Zero-based numeric index corresponding to currently active tab. */
      tabIndex: computed(() => tabs.indexOf(tab())),
    })),
    withMethods((store) => ({
      /**
       * Sets active tab from zero-based numeric index.
       *
       * @param index Index of target tab within `tabs` array.
       */
      setTabIndex(index: number): void {
        patchState(store, { tab: tabs[index] });
      },
    })),
  );
}

/**
 * Signal store feature managing visibility and expansion state of collapsible panels
 * bound to active `tab` state (typically provided by {@link withTabs}).
 *
 * @template Config Mapping of panel identifiers to lists of tab identifiers where each panel is visible.
 * @template Panel Union type of panel identifiers derived from `Config` keys.
 * @param config Configuration object associating each panel with visible tabs.
 * @returns Signal store feature with `panelsExpanded` state, `panelsVisibility` computed map,
 *   and panel query/mutation methods.
 */
export function withPanels<
  const Config extends Record<string, readonly string[]>,
  Panel extends keyof Config & string,
>(config: Config) {
  const panels = Object.keys(config) as Panel[];

  return signalStoreFeature(
    // Require `tab` property in host store state (commonly supplied by `withTabs`).
    { state: type<{ tab: string }>() },

    withState({
      /**
       * Expansion state map keyed by panel identifier (only first panel starts expanded).
       */
      panelsExpanded: panels.reduce(
        (acc, panel, index) => ({ ...acc, [panel]: index === 0 }),
        {},
      ) as Record<Panel, boolean>,
    }),

    withComputed(({ tab }) => ({
      /**
       * Visibility state map keyed by panel identifier, derived from active `tab`.
       */
      panelsVisibility: computed(
        () =>
          panels.reduce(
            (acc, panel) => ({ ...acc, [panel]: config[panel].includes(tab()) }),
            {},
          ) as Record<Panel, boolean>,
      ),
    })),

    withMethods((store) => ({
      /**
       * Checks whether specified panel is visible under active tab.
       *
       * @param panel Panel identifier to check.
       * @returns `true` if panel is visible; otherwise `false`.
       */
      isPanelVisible(panel: Panel): boolean {
        return store.panelsVisibility()[panel];
      },

      /**
       * Checks whether specified panel is currently expanded.
       *
       * @param panel Panel identifier to check.
       * @returns `true` if panel is expanded; otherwise `false`.
       */
      isPanelExpanded(panel: Panel): boolean {
        return store.panelsExpanded()[panel];
      },

      /**
       * Updates expansion state of specified panel.
       *
       * @param panel Panel identifier to update.
       * @param expanded Target expansion state.
       */
      setPanelExpanded(panel: Panel, expanded: boolean): void {
        patchState(store, ({ panelsExpanded }) => ({
          panelsExpanded: {
            ...panelsExpanded,
            [panel]: expanded,
          },
        }));
      },

      /**
       * Toggles expansion state of specified panel.
       *
       * @param panel Panel identifier to toggle.
       */
      togglePanel(panel: Panel): void {
        patchState(store, ({ panelsExpanded }) => ({
          panelsExpanded: {
            ...panelsExpanded,
            [panel]: !panelsExpanded[panel],
          },
        }));
      },
    })),
  );
}
