/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/// <reference types="@angular/localize" />

import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { bootstrapApplication } from '@angular/platform-browser';
import { initSettingsFromStorage } from '@core/settings/settings.runtime';

registerLocaleData(localeEs, 'es');
initSettingsFromStorage();

Promise.all([import('./app/app'), import('./app/app.config')])
  .then(([{ App }, { appConfig }]) => bootstrapApplication(App, appConfig))
  .catch((err) => console.error(err));
