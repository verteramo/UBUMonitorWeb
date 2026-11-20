/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { withStorage } from '@core/stores/features/storage.feature';
import { withPanels, withTabs } from '@core/stores/features/tab.feature';
import { patchState, signalStore, withHooks, withMethods, withState } from '@ngrx/signals';

type DashboardState = {
  sidenavOpened: boolean;
};

const initialState: DashboardState = {
  sidenavOpened: true,
};

/**
 * Store local para el dashboard.
 */
export const DashboardStore = signalStore(
  withState(initialState),
  withTabs('visual', 'compare', 'forums', 'risk', 'enrolment', 'events', 'clustering'),
  withPanels({
    participants: ['visual', 'compare', 'forums', 'risk', 'enrolment', 'clustering'],
    metrics: ['visual', 'compare', 'forums', 'events', 'clustering'],
  }),
  withMethods((store) => ({
    /**
     * Establece el estado abierto de la barra lateral.
     *
     * @param sidenavOpened Nuevo estado.
     */
    setSidenavOpened(sidenavOpened: boolean): void {
      patchState(store, { sidenavOpened });
    },
  })),
  withHooks({
    onInit(store) {
      store.setPanelExpanded('metrics', true);
    },
  }),
  withStorage(sessionStorage, 'dashboard'),
);
