/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn } from '@angular/common/http';
import { inject, LOCALE_ID } from '@angular/core';
import { clearTranslations, loadTranslations } from '@angular/localize';
import esMessages from '@locale/messages.es.json';
import { AppLocale } from './settings.model';

const LOCALE_STORAGE_KEY = 'ubumonitor.locale';

/**
 * Persists the locale in `localStorage`, loads or clears runtime `@angular/localize`
 * translations, and updates `<html lang="...">`.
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

/**
 * Returns the active {@link AppLocale} derived from `<html lang>`.
 */
export function resolveDocumentLocale(): AppLocale {
  return document.documentElement.lang === 'es' ? 'es' : 'en';
}

/**
 * HTTP interceptor that attaches the active {@link LOCALE_ID} as the `Accept-Language`
 * header on every outgoing request.
 */
export const localeInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ setHeaders: { 'Accept-Language': inject(LOCALE_ID) } }));
