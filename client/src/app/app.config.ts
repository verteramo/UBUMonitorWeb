/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideRouter, withHashLocation } from '@angular/router';
import { appErrorInterceptor } from '@core/interceptors/app-error.interceptor';
import { platform } from '@core/platform';
import { localeInterceptor, provideSettings } from '@core/settings/settings.runtime';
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
    platform.asEnvironmentProviders(),
    provideSettings(),
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withHashLocation()),
    provideHttpClient(
      withInterceptors([...platform.interceptors, localeInterceptor, appErrorInterceptor]),
    ),
    provideEchartsCore({ echarts: () => import('echarts') }),
  ],
};
