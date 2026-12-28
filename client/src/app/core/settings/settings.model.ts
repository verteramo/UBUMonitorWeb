/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { Signal } from '@angular/core';

/*********************************************************************
 * Storage Keys
 ********************************************************************/

/** `sessionStorage` key caching authenticated user settings. */
export const SETTINGS_USER_STORAGE_KEY = 'settings-user';

/** `localStorage` key caching unauthenticated system settings. */
export const SETTINGS_SYSTEM_STORAGE_KEY = 'settings-system';

/*********************************************************************
 * Locale
 ********************************************************************/

/** Supported application UI locale identifiers. */
export const APP_LOCALES = ['en', 'es', 'it', 'fr', 'pt', 'de', 'ca', 'eu', 'gl'] as const;

/** Supported application UI locales. */
export type AppLocale = (typeof APP_LOCALES)[number];

/** Selectable UI language option. */
export type LocaleOption = {
  id: AppLocale;
  label: string;
};

/** Returns localized UI language options evaluated against the active `$localize` table. */
export function getLocaleOptions(): readonly LocaleOption[] {
  return [
    { id: 'en', label: $localize`:@@core.english:English` },
    { id: 'es', label: $localize`:@@core.spanish:Spanish` },
    { id: 'it', label: $localize`:@@core.italian:Italian` },
    { id: 'fr', label: $localize`:@@core.french:French` },
    { id: 'pt', label: $localize`:@@core.portuguese:Portuguese` },
    { id: 'de', label: $localize`:@@core.german:German` },
    { id: 'ca', label: $localize`:@@core.catalan:Catalan` },
    { id: 'eu', label: $localize`:@@core.basque:Basque` },
    { id: 'gl', label: $localize`:@@core.galician:Galician` },
  ];
}

/** Type guard checking whether an arbitrary value is a supported {@link AppLocale}. */
export function isAppLocale(value: unknown): value is AppLocale {
  return typeof value === 'string' && (APP_LOCALES as readonly string[]).includes(value);
}

/*********************************************************************
 * Theme & Palette
 ********************************************************************/

/** Supported UI color scheme mode identifiers. */
export const APP_THEMES = ['system', 'light', 'dark'] as const;

/** Supported color scheme modes. */
export type Theme = (typeof APP_THEMES)[number];

/** Selectable UI color scheme option. */
export type ThemeOption = {
  id: Theme;
  label: string;
  icon: string;
};

/** Returns localized color scheme options evaluated against the active `$localize` table. */
export function getThemeOptions(): readonly ThemeOption[] {
  return [
    { id: 'system', label: $localize`:@@common.system:System`, icon: 'brightness_auto' },
    { id: 'light', label: $localize`:@@core.light:Light`, icon: 'light_mode' },
    { id: 'dark', label: $localize`:@@common.dark:Dark`, icon: 'dark_mode' },
  ];
}

/** Cyclic transition map for {@link Theme}. */
export const ThemeCycle: Record<Theme, Theme> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

/** Type guard checking whether an arbitrary value is a supported {@link Theme}. */
export function isTheme(value: unknown): value is Theme {
  return typeof value === 'string' && (APP_THEMES as readonly string[]).includes(value);
}

/** Supported visual color palette identifiers. */
export const APP_PALETTES = ['dark', 'azure', 'cyan', 'violet', 'orange', 'rose'] as const;

/** Supported visual color palettes. */
export type Palette = (typeof APP_PALETTES)[number];

/** Selectable UI color palette option. */
export type PaletteOption = {
  id: Palette;
  label: string;
  swatch: string;
};

/** Returns localized color palette options evaluated against the active `$localize` table. */
export function getPaletteOptions(): readonly PaletteOption[] {
  return [
    { id: 'dark', label: $localize`:@@common.dark:Dark`, swatch: '#21252b' },
    { id: 'azure', label: $localize`:@@core.azure:Azure`, swatch: '#0061a4' },
    { id: 'cyan', label: $localize`:@@core.cyan:Cyan`, swatch: '#006874' },
    { id: 'violet', label: $localize`:@@core.violet:Violet`, swatch: '#6750a4' },
    { id: 'orange', label: $localize`:@@core.orange:Orange`, swatch: '#8b5000' },
    { id: 'rose', label: $localize`:@@core.rose:Rose`, swatch: '#984061' },
  ];
}

/** Type guard checking whether an arbitrary value is a supported {@link Palette}. */
export function isPalette(value: unknown): value is Palette {
  return typeof value === 'string' && (APP_PALETTES as readonly string[]).includes(value);
}

/*********************************************************************
 * Appearance State & Facade Contract
 ********************************************************************/

/** Core UI appearance and localization state slice shared across system and user stores. */
export type AppearanceState = {
  locale: AppLocale;
  theme: Theme;
  palette: Palette;
};

/** Default initial state for UI appearance settings. */
export const appearanceInitialState: AppearanceState = {
  locale: 'en',
  theme: 'system',
  palette: 'dark',
};

/**
 * Minimal reactive contract exposed by the unified settings facade and domain stores
 * managing {@link AppearanceState}.
 */
export type SettingsFacade = {
  /** Whether initial hydration of the active settings store is still in progress. */
  readonly isLoading: Signal<boolean>;

  /** Active UI locale identifier (`'en'`, `'es'`, `'it'`, `'fr'`, `'pt'`, `'de'`, `'ca'`, `'eu'`, or `'gl'`). */
  readonly locale: Signal<AppLocale>;

  /** Active theme mode (`'system'`, `'light'`, or `'dark'`). */
  readonly theme: Signal<Theme>;

  /** Next theme mode in the cyclic {@link ThemeCycle} sequence. */
  readonly nextTheme: Signal<Theme>;

  /** Whether the resolved active color scheme is effectively dark (including OS `'system'` preference). */
  readonly isDarkTheme: Signal<boolean>;

  /** Active visual color palette identifier. */
  readonly palette: Signal<Palette>;

  /** Updates the active UI locale and triggers a clean reload once persisted. */
  setLocale(locale: AppLocale): void;

  /** Cycles the active theme mode to the next value in {@link ThemeCycle}. */
  toggleTheme(): void;

  /** Sets the active theme mode. */
  setTheme(theme: Theme): void;

  /** Updates the active visual color palette. */
  setPalette(palette: Palette): void;
};
