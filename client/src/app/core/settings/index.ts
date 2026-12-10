/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { EnvironmentProviders, LOCALE_ID, makeEnvironmentProviders } from '@angular/core';
import { resolveDocumentLocale } from './settings.runtime';

export * from './settings.feature';
export * from './settings.model';
export * from './settings.runtime';
export * from './settings.store';

/**
 * Registers the runtime {@link LOCALE_ID} provider derived from `<html lang>`.
 */
export function provideSettings(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: LOCALE_ID,
      useFactory: resolveDocumentLocale,
    },
  ]);
}
