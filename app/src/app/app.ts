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
import { PlatformService } from '@core/platform';
import { SettingsStore } from '@core/settings';

/**
 * Root application component managing the router outlet, platform runtime hooks,
 * and active theme/palette synchronization.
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
  private readonly settings = inject(SettingsStore);
  private readonly platformService = inject(PlatformService);

  constructor() {
    this.platformService.initialize();

    effect(() => {
      const element = this.document.documentElement;
      this.renderer.removeClass(element, 'light');
      this.renderer.removeClass(element, 'dark');

      const theme = this.settings.theme();
      if (theme !== 'system') {
        this.renderer.addClass(element, theme);
      }
    });

    effect(() => {
      this.renderer.setAttribute(
        this.document.documentElement,
        'data-palette',
        this.settings.palette(),
      );
    });
  }
}
