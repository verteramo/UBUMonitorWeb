/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/// <reference types="@angular/localize" />

import { registerLocaleData } from '@angular/common';
import localeEs from '@angular/common/locales/es';
import { bootstrapApplication } from '@angular/platform-browser';
import { initLocaleFromStorage } from '@core/services/locale.service';

registerLocaleData(localeEs, 'es');
initLocaleFromStorage();

Promise.all([import('./app/app'), import('./app/app.config')])
  .then(([{ App }, { appConfig }]) => bootstrapApplication(App, appConfig))
  .catch((err) => console.error(err));
