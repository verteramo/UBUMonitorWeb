/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { EnvironmentProviders, Provider, isDevMode } from '@angular/core';
import { provideServiceWorker } from '@angular/service-worker';
import { environment as env } from '@env/environment';
import { PlatformService } from './platform.service';

/**
 * Standard browser / PWA platform implementation.
 */
export class WebPlatformService extends PlatformService {
  readonly callbackScheme = `web+${env.project.callbackScheme}`;

  override get providers(): Array<Provider | EnvironmentProviders> {
    return [
      provideServiceWorker('ngsw-worker.js', {
        enabled: !isDevMode(),
        registrationStrategy: 'registerWhenStable:30000',
      }),
    ];
  }

  async openExternalUrl(url: string): Promise<void> {
    window.location.href = url;
  }
}
