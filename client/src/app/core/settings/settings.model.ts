/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

/*********************************************************************
 * Locale
 ********************************************************************/

/** Supported application UI locales. */
export type AppLocale = 'en' | 'es';

/** Selectable UI language option. */
export type LocaleOption = {
  id: AppLocale;
  label: string;
};

/** Predefined UI language options available in the selector. */
export const LocaleOptions: readonly LocaleOption[] = [
  { id: 'en', label: $localize`English` },
  { id: 'es', label: $localize`Spanish` },
];

/*********************************************************************
 * Theme & Palette
 ********************************************************************/

/** Supported color scheme modes. */
export type Theme = 'system' | 'light' | 'dark';

/** Cyclic transition map for {@link Theme}. */
export const ThemeCycle: Record<Theme, Theme> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

/** Supported visual color palettes. */
export type Palette = 'dark' | 'azure' | 'cyan' | 'violet' | 'orange' | 'rose';

/** Selectable UI color palette option. */
export type PaletteOption = {
  id: Palette;
  label: string;
  swatch: string;
};

/** Predefined color palette options available in the UI. */
export const PaletteOptions: readonly PaletteOption[] = [
  { id: 'dark', label: $localize`Dark`, swatch: '#21252b' },
  { id: 'azure', label: $localize`Azure`, swatch: '#0061a4' },
  { id: 'cyan', label: $localize`Cyan`, swatch: '#006874' },
  { id: 'violet', label: $localize`Violet`, swatch: '#6750a4' },
  { id: 'orange', label: $localize`Orange`, swatch: '#8b5000' },
  { id: 'rose', label: $localize`Rose`, swatch: '#984061' },
];

/*********************************************************************
 * Settings State
 ********************************************************************/

/** Store state slice holding UI locale, theme, and color palette. */
export type SettingsState = {
  locale: AppLocale;
  theme: Theme;
  palette: Palette;
};

/** Default initial state for UI settings. */
export const settingsInitialState: SettingsState = {
  locale: 'en',
  theme: 'system',
  palette: 'dark',
};
