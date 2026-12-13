/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, effect, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PlatformService } from '@core/platform/platform.service';
import { SettingsFacade } from '@core/settings/settings.model';
import { applyDocumentAppearance } from '@core/settings/settings.runtime';
import { SettingsStore } from '@core/settings/settings.store';
import { SplashComponent } from '@shared/components/splash.component';

/**
 * Root application component managing the router outlet, platform runtime hooks,
 * active theme/palette synchronization, and splash overlay while active settings
 * hydration completes.
 *
 * @see https://angular.dev/reference/configs/file-structure
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, SplashComponent],
  template: `
    @if (settings.isLoading()) {
      <app-splash />
    } @else {
      <router-outlet />
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class App {
  protected readonly settings: SettingsFacade = inject(SettingsStore);
  private readonly platformService = inject(PlatformService);

  constructor() {
    this.platformService.initialize();

    effect(() => {
      applyDocumentAppearance(this.settings.theme(), this.settings.palette());
    });
  }
}
