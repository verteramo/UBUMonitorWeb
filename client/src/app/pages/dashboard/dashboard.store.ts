/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { computed } from '@angular/core';
import { withStorage } from '@core/stores/features/storage.feature';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';

const DASHBOARD_TABS = [
  'visual',
  'compare',
  'forums',
  'risk',
  'enrolment',
  'events',
  'clustering',
] as const;

export type DashboardTab = (typeof DASHBOARD_TABS)[number];

export type DashboardPanel = 'participants' | 'metrics';

const PANEL_VISIBLE_TABS: Record<DashboardPanel, readonly DashboardTab[]> = {
  participants: ['visual', 'compare', 'forums', 'risk', 'enrolment', 'clustering'],
  metrics: ['visual', 'compare', 'forums', 'events', 'clustering'],
};

type DashboardState = {
  isSidenavOpened: boolean;
  tab: DashboardTab;
  panelsExpanded: Record<DashboardPanel, boolean>;
};

const initialState: DashboardState = {
  isSidenavOpened: true,
  tab: DASHBOARD_TABS[0],
  panelsExpanded: {
    participants: true,
    metrics: true,
  },
};

/**
 * Scoped store managing dashboard layout, active tab navigation, and side panel state.
 */
export const DashboardStore = signalStore(
  withState(initialState),

  withComputed(({ tab }) => ({
    /** Zero-based numeric index corresponding to currently active tab. */
    tabIndex: computed(() => DASHBOARD_TABS.indexOf(tab())),

    /** Visibility state map keyed by panel identifier, derived from active `tab`. */
    panelsVisibility: computed<Record<DashboardPanel, boolean>>(() => ({
      participants: PANEL_VISIBLE_TABS.participants.includes(tab()),
      metrics: PANEL_VISIBLE_TABS.metrics.includes(tab()),
    })),
  })),

  withMethods((store) => ({
    /**
     * Updates the open/collapsed state of the side navigation drawer.
     *
     * @param isSidenavOpened Target open state.
     */
    setIsSidenavOpened(isSidenavOpened: boolean): void {
      patchState(store, { isSidenavOpened });
    },

    /**
     * Sets active tab from zero-based numeric index.
     *
     * @param index Index of target tab within `DASHBOARD_TABS`.
     */
    setTabIndex(index: number): void {
      const nextTab = DASHBOARD_TABS[index];
      if (nextTab) {
        patchState(store, { tab: nextTab });
      }
    },

    /**
     * Checks whether specified panel is visible under active tab.
     *
     * @param panel Panel identifier to check.
     * @returns `true` if panel is visible; otherwise `false`.
     */
    isPanelVisible(panel: DashboardPanel): boolean {
      return store.panelsVisibility()[panel];
    },

    /**
     * Checks whether specified panel is currently expanded.
     *
     * @param panel Panel identifier to check.
     * @returns `true` if panel is expanded; otherwise `false`.
     */
    isPanelExpanded(panel: DashboardPanel): boolean {
      return store.panelsExpanded()[panel];
    },

    /**
     * Updates expansion state of specified panel.
     *
     * @param panel Panel identifier to update.
     * @param expanded Target expansion state.
     */
    setPanelExpanded(panel: DashboardPanel, expanded: boolean): void {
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
    togglePanel(panel: DashboardPanel): void {
      patchState(store, ({ panelsExpanded }) => ({
        panelsExpanded: {
          ...panelsExpanded,
          [panel]: !panelsExpanded[panel],
        },
      }));
    },
  })),

  withStorage(sessionStorage, 'dashboard', { clearOnDestroy: true }),
);
