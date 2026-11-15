/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  Component,
  computed,
  DOCUMENT,
  effect,
  inject,
  Injector,
  Renderer2,
  Signal,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { Theme } from '@core/models/theme';
import { SessionStore } from '@core/stores/session.store';
import { SystemPreferencesStore } from '@core/stores/system-preferences.store';
import { UserPreferencesStore } from '@core/stores/user-preferences.store';

interface PreferencesStore {
  theme: Signal<Theme>;
}

/**
 * Root application component managing the router outlet and active theme class.
 *
 * @see https://angular.dev/reference/configs/file-structure
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
})
export class App {
  private readonly document = inject(DOCUMENT);
  private readonly renderer = inject(Renderer2);
  private readonly injector = inject(Injector);

  private readonly sessionStore = inject(SessionStore);
  private readonly systemPreferencesStore = inject(SystemPreferencesStore);

  protected readonly preferencesStore = computed<PreferencesStore>(() => {
    if (this.sessionStore.user() != null) {
      return this.injector.get(UserPreferencesStore);
    }

    return this.systemPreferencesStore;
  });

  constructor() {
    effect(() => {
      const element = this.document.documentElement;
      this.renderer.removeClass(element, 'light');
      this.renderer.removeClass(element, 'dark');

      const theme = this.preferencesStore().theme();
      if (theme !== 'system') {
        this.renderer.addClass(element, theme);
      }
    });
  }
}
