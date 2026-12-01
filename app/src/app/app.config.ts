/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  isDevMode,
  LOCALE_ID,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { provideServiceWorker } from '@angular/service-worker';
import { authInterceptor } from '@core/interceptors/auth.interceptor';
import { errorInterceptor } from '@core/interceptors/error.interceptor';
import { localeInterceptor } from '@core/interceptors/locale.interceptor';
import { tauriInterceptor } from '@core/interceptors/tauri.interceptor';
import { isTauri } from '@tauri-apps/api/core';
import { provideEchartsCore } from 'ngx-echarts';
import { routes } from './app.routes';

/**
 * Application configuration.
 * Configures global providers, routing strategy, HTTP interceptors, and localization.
 *
 * @see https://angular.dev/reference/configs/file-structure
 */
export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation()),
    provideHttpClient(
      withInterceptors([tauriInterceptor, localeInterceptor, authInterceptor, errorInterceptor]),
    ),
    provideServiceWorker('ngsw-worker.js', {
      enabled: !isDevMode() && !isTauri(),
      registrationStrategy: 'registerWhenStable:30000',
    }),
    provideEchartsCore({ echarts: () => import('echarts') }),
    {
      provide: LOCALE_ID,
      useFactory: () => (document.documentElement.lang === 'es' ? 'es' : 'en'),
    },
  ],
};
