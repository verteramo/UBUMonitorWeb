/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { clearTranslations, loadTranslations } from '@angular/localize';
import esMessages from '../../../locale/messages.es.json';

/*********************************************************************
 * Types & Constants
 ********************************************************************/

/** Supported application UI locales. */
export type AppLocale = 'en' | 'es';

const LOCALE_STORAGE_KEY = 'ubumonitor.locale';

/*********************************************************************
 * Helpers
 ********************************************************************/

/**
 * Persists the locale, loads or clears runtime `@angular/localize` translations,
 * and updates the document language attribute.
 *
 * @param locale Target application locale.
 */
export function applyRuntimeTranslations(locale: AppLocale): void {
  localStorage.setItem(LOCALE_STORAGE_KEY, locale);

  if (locale === 'es') {
    loadTranslations(esMessages.translations);
  } else {
    clearTranslations();
  }

  document.documentElement.lang = locale;
}

/**
 * Reads the persisted locale before Angular bootstraps components and applies
 * its runtime `$localize` translation table.
 *
 * @returns Active locale code (`'en'` or `'es'`).
 */
export function initLocaleFromStorage(): AppLocale {
  const stored = localStorage.getItem(LOCALE_STORAGE_KEY);
  const locale: AppLocale = stored === 'es' ? 'es' : 'en';
  applyRuntimeTranslations(locale);
  return locale;
}
