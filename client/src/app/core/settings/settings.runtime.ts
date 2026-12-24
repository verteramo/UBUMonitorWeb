/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn } from '@angular/common/http';
import { EnvironmentProviders, LOCALE_ID, inject, makeEnvironmentProviders } from '@angular/core';
import { clearTranslations, loadTranslations } from '@angular/localize';
import caMessages from '@locale/messages.ca.json';
import deMessages from '@locale/messages.de.json';
import esMessages from '@locale/messages.es.json';
import euMessages from '@locale/messages.eu.json';
import frMessages from '@locale/messages.fr.json';
import glMessages from '@locale/messages.gl.json';
import itMessages from '@locale/messages.it.json';
import ptMessages from '@locale/messages.pt.json';
import {
  AppLocale,
  AppearanceState,
  Palette,
  SETTINGS_SYSTEM_STORAGE_KEY,
  SETTINGS_USER_STORAGE_KEY,
  Theme,
  appearanceInitialState,
  isAppLocale,
  isPalette,
  isTheme,
} from './settings.model';

/** Runtime `@angular/localize` translation tables indexed by non-default {@link AppLocale}. */
const TRANSLATIONS_BY_LOCALE: Partial<Record<AppLocale, Record<string, string>>> = {
  es: esMessages.translations,
  it: itMessages.translations,
  fr: frMessages.translations,
  pt: ptMessages.translations,
  de: deMessages.translations,
  ca: caMessages.translations,
  eu: euMessages.translations,
  gl: glMessages.translations,
};

/**
 * Normalizes an arbitrary locale candidate to a supported {@link AppLocale}.
 *
 * @param candidate Raw locale identifier or browser language tag.
 * @returns Supported {@link AppLocale}, falling back to {@link appearanceInitialState.locale}.
 */
export function normalizeLocale(candidate: string | null | undefined): AppLocale {
  if (candidate) {
    const base = candidate.toLowerCase().split('-')[0];
    if (isAppLocale(base)) {
      return base;
    }
  }
  return appearanceInitialState.locale;
}

/**
 * Reads the active locale directly from `<html lang>` on the document root.
 *
 * @returns Normalized {@link AppLocale} currently stamped on `document.documentElement.lang`.
 */
export function resolveDocumentLocale(): AppLocale {
  return normalizeLocale(document.documentElement.lang);
}

/**
 * Applies theme classes (`.light` / `.dark`) and `[data-palette]` onto `<html>`
 * before or during rendering to prevent unstyled flashes.
 *
 * @param theme Active theme mode (`'system'`, `'light'`, or `'dark'`).
 * @param palette Active palette identifier.
 */
export function applyDocumentAppearance(theme: Theme, palette: Palette): void {
  const root = document.documentElement;
  root.classList.remove('light', 'dark');

  if (theme !== 'system') {
    root.classList.add(theme);
  }

  root.setAttribute('data-palette', palette);
}

/**
 * Loads or clears runtime `@angular/localize` translation tables for `locale`
 * and updates `<html lang>`.
 *
 * @param locale Target UI locale.
 */
export function applyRuntimeTranslations(locale: AppLocale): void {
  const translations = TRANSLATIONS_BY_LOCALE[locale];
  clearTranslations();

  if (translations) {
    loadTranslations(translations);
  }

  document.documentElement.lang = locale;
}

/**
 * Synchronously bootstraps initial theme, palette, and runtime translations from Web Storage
 * prior to `bootstrapApplication()`, prioritizing active user session settings over system defaults.
 */
export function initSettingsFromStorage(): void {
  const readSnapshot = (storage: Storage, key: string): Partial<AppearanceState> | null => {
    try {
      const raw = storage.getItem(key);
      return raw ? (JSON.parse(raw) as Partial<AppearanceState>) : null;
    } catch {
      return null;
    }
  };

  const active =
    readSnapshot(sessionStorage, SETTINGS_USER_STORAGE_KEY) ??
    readSnapshot(localStorage, SETTINGS_SYSTEM_STORAGE_KEY);

  const locale = normalizeLocale(active?.locale ?? navigator.language);
  const theme = isTheme(active?.theme) ? active.theme : appearanceInitialState.theme;
  const palette = isPalette(active?.palette) ? active.palette : appearanceInitialState.palette;

  applyDocumentAppearance(theme, palette);
  applyRuntimeTranslations(locale);
}

/**
 * Registers Angular's root `LOCALE_ID` provider synchronized with `<html lang>`.
 *
 * @returns Environment providers configuring `LOCALE_ID`.
 */
export function provideSettings(): EnvironmentProviders {
  return makeEnvironmentProviders([
    {
      provide: LOCALE_ID,
      useFactory: resolveDocumentLocale,
    },
  ]);
}

/**
 * HTTP interceptor attaching the active {@link LOCALE_ID} as the `Accept-Language`
 * header on outgoing requests.
 */
export const localeInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ setHeaders: { 'Accept-Language': inject(LOCALE_ID) } }));
