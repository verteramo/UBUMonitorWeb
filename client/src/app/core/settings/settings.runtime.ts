/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { registerLocaleData } from '@angular/common';
import { HttpInterceptorFn } from '@angular/common/http';
import { EnvironmentProviders, LOCALE_ID, inject, makeEnvironmentProviders } from '@angular/core';
import { clearTranslations, loadTranslations } from '@angular/localize';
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

/** Expected structure of a dynamically imported translation module. */
type TranslationModule = { default: { translations: Record<string, string> } };

/** Tuple containing the resolved translation table and Angular locale data. */
type LocaleBundle = [TranslationModule, { default: unknown }];

/** Dynamic loaders for runtime `@angular/localize` translations and Angular locale data. */
const LOCALE_LOADERS: Partial<Record<AppLocale, () => Promise<LocaleBundle>>> = {
  es: () => Promise.all([import('@locale/messages.es.json'), import('@angular/common/locales/es')]),
  it: () => Promise.all([import('@locale/messages.it.json'), import('@angular/common/locales/it')]),
  fr: () => Promise.all([import('@locale/messages.fr.json'), import('@angular/common/locales/fr')]),
  pt: () => Promise.all([import('@locale/messages.pt.json'), import('@angular/common/locales/pt')]),
  de: () => Promise.all([import('@locale/messages.de.json'), import('@angular/common/locales/de')]),
  ca: () => Promise.all([import('@locale/messages.ca.json'), import('@angular/common/locales/ca')]),
  eu: () => Promise.all([import('@locale/messages.eu.json'), import('@angular/common/locales/eu')]),
  gl: () => Promise.all([import('@locale/messages.gl.json'), import('@angular/common/locales/gl')]),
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
 * Dynamically loads or clears runtime `@angular/localize` translation tables and Angular
 * locale formatting data for `locale`, then updates `<html lang>`.
 *
 * @param locale Target UI locale.
 */
export async function applyRuntimeTranslations(locale: AppLocale): Promise<void> {
  clearTranslations();

  const loader = LOCALE_LOADERS[locale];
  if (loader) {
    const [translationMod, localeDataMod] = await loader();
    loadTranslations(translationMod.default.translations);
    registerLocaleData(localeDataMod.default, locale);
  }

  document.documentElement.lang = locale;
}

/**
 * Bootstraps initial theme, palette, and runtime translations from Web Storage
 * prior to `bootstrapApplication()`, prioritizing active user session settings over system defaults.
 */
export async function initSettingsFromStorage(): Promise<void> {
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
  await applyRuntimeTranslations(locale);
}

/** Registers Angular's root `LOCALE_ID` provider synchronized with `<html lang>`. */
export const provideSettings = (): EnvironmentProviders =>
  makeEnvironmentProviders([{ provide: LOCALE_ID, useFactory: resolveDocumentLocale }]);

/**
 * HTTP interceptor attaching the active {@link LOCALE_ID} as the `Accept-Language`
 * header on outgoing requests.
 */
export const localeInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ setHeaders: { 'Accept-Language': inject(LOCALE_ID) } }));
