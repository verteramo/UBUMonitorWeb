/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/// <reference types="@angular/localize" />

import { bootstrapApplication } from '@angular/platform-browser';
import { initSettingsFromStorage } from '@core/settings/settings.runtime';

/**
 * Initializes runtime settings, translations, and locale data in parallel with
 * the root component and application configuration before bootstrapping Angular.
 */
Promise.all([initSettingsFromStorage(), import('./app/app'), import('./app/app.config')])
  .then(([, { App }, { appConfig }]) => bootstrapApplication(App, appConfig))
  .catch((err) => console.error(err));
