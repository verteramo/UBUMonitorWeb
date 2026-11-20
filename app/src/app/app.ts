/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  effect,
  inject,
  Renderer2,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PreferencesStore } from '@core/stores/preferences.store';

/**
 * Root application component managing the router outlet and active theme and palette attributes.
 *
 * @see https://angular.dev/reference/configs/file-structure
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet],
  template: `<router-outlet />`,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  private readonly document = inject(DOCUMENT);
  private readonly renderer = inject(Renderer2);
  private readonly preferencesStore = inject(PreferencesStore);

  constructor() {
    effect(() => {
      const element = this.document.documentElement;
      this.renderer.removeClass(element, 'light');
      this.renderer.removeClass(element, 'dark');

      const theme = this.preferencesStore.activeStore().theme();
      if (theme !== 'system') {
        this.renderer.addClass(element, theme);
      }
    });

    effect(() => {
      const element = this.document.documentElement;
      this.renderer.setAttribute(
        element,
        'data-palette',
        this.preferencesStore.activeStore().palette(),
      );
    });
  }
}
