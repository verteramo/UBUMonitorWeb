/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

export type Theme = 'system' | 'light' | 'dark';

export const ThemeCycle: Record<Theme, Theme> = {
  system: 'light',
  light: 'dark',
  dark: 'system',
};

export type Palette = 'dark' | 'azure' | 'cyan' | 'violet' | 'orange' | 'rose';

export interface PaletteOption {
  readonly id: Palette;
  readonly label: string;
  readonly swatch: string;
}

export const PaletteOptions: readonly PaletteOption[] = [
  { id: 'dark', label: $localize`Dark`, swatch: '#21252b' },
  { id: 'azure', label: $localize`Azure`, swatch: '#0061a4' },
  { id: 'cyan', label: $localize`Cyan`, swatch: '#006874' },
  { id: 'violet', label: $localize`Violet`, swatch: '#6750a4' },
  { id: 'orange', label: $localize`Orange`, swatch: '#8b5000' },
  { id: 'rose', label: $localize`Rose`, swatch: '#984061' },
];
