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
  LOCALE_ID,
  Renderer2,
} from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { AppLocale, applyRuntimeTranslations } from '@core/services/locale.service';
import { StorageStore } from '@core/stores/storage.store';

/**
 * Root application component managing the router outlet and active theme, palette,
 * and locale synchronization.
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
  private readonly storageStore = inject(StorageStore);
  private readonly bootLocale: AppLocale = inject(LOCALE_ID) === 'es' ? 'es' : 'en';

  private reloadScheduled = false;

  constructor() {
    effect(() => {
      const element = this.document.documentElement;
      this.renderer.removeClass(element, 'light');
      this.renderer.removeClass(element, 'dark');

      const theme = this.storageStore.activeStore().theme();
      if (theme !== 'system') {
        this.renderer.addClass(element, theme);
      }
    });

    effect(() => {
      const element = this.document.documentElement;
      this.renderer.setAttribute(
        element,
        'data-palette',
        this.storageStore.activeStore().palette(),
      );
    });

    effect(() => {
      const activeLocale = this.storageStore.activeStore().locale();
      if (activeLocale === this.bootLocale) return;

      applyRuntimeTranslations(activeLocale);

      if (!this.reloadScheduled) {
        this.reloadScheduled = true;
        this.renderer.setStyle(this.document.documentElement, 'visibility', 'hidden');
        setTimeout(() => this.document.defaultView?.location.reload(), 150);
      }
    });
  }
}
