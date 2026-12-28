/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDividerModule } from '@angular/material/divider';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltip, MatTooltipModule } from '@angular/material/tooltip';
import {
  AppLocale,
  Palette,
  SettingsFacade,
  getLocaleOptions,
  getPaletteOptions,
  getThemeOptions,
} from '@core/settings/settings.model';
import { SettingsStore } from '@core/settings/settings.store';

/**
 * Compact toolbar control to switch UI language, toggle application visual theme,
 * and select color palette through {@link SettingsFacade}.
 */
@Component({
  selector: 'app-appearance-toggle',
  imports: [MatButtonModule, MatDividerModule, MatIconModule, MatMenuModule, MatTooltipModule],
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .language-trigger {
      position: relative;
    }

    .language-badge {
      position: absolute;
      right: 1px;
      bottom: 1px;
      z-index: 1;
      min-width: 15px;
      padding: 0 2px;
      border-radius: 3px;
      border: 1.5px solid var(--app-locale-badge-color, var(--mat-sys-surface));
      background-color: var(--app-locale-badge-bg, var(--mat-sys-on-surface-variant));
      color: var(--app-locale-badge-color, var(--mat-sys-surface));
      font-family: monospace;
      font-size: 0.56rem;
      font-weight: 700;
      line-height: 1.2;
      text-align: center;
      text-transform: uppercase;
      pointer-events: none;
    }

    .locale-code {
      min-width: 22px;
      padding: 1px 4px;
      border-radius: 3px;
      border: 1px solid color-mix(in srgb, var(--mat-sys-on-surface) 25%, transparent);
      font-family: monospace;
      font-size: 0.7rem;
      font-weight: 600;
      line-height: 1.3;
      text-align: center;
      text-transform: uppercase;
      flex-shrink: 0;
    }

    .palette-swatch {
      width: 12px;
      height: 12px;
      border-radius: 3px;
      border: 1px solid color-mix(in srgb, var(--mat-sys-on-surface) 25%, transparent);
      flex-shrink: 0;
    }

    .palette-label {
      flex: 1;
      line-height: 1.2;
    }
  `,
  template: `
    <!-- Language selector -->
    <button
      #languageTrigger="matMenuTrigger"
      class="language-trigger"
      mat-icon-button
      type="button"
      [matMenuTriggerFor]="languageMenu"
      i18n-matTooltip="@@common.language"
      matTooltip="Language"
      [matTooltipDisabled]="languageTrigger.menuOpen"
      i18n-aria-label="@@common.language"
      aria-label="Language"
    >
      <mat-icon aria-hidden="true">language</mat-icon>
      <span class="language-badge" aria-hidden="true">{{ settings.locale() }}</span>
    </button>

    <mat-menu #languageMenu="matMenu" class="app-window-menu" [overlapTrigger]="false">
      <div class="menu-header" i18n="@@common.language">Language</div>
      <mat-divider />

      @for (option of localeOptions(); track option.id) {
        <button
          mat-menu-item
          role="menuitemradio"
          [attr.aria-checked]="settings.locale() === option.id"
          [class.active-menu-item]="settings.locale() === option.id"
          (click)="onSelectLocale(option.id)"
        >
          <span class="app-menu-item-row">
            <span class="app-menu-item-left">
              <span class="locale-code" aria-hidden="true">{{ option.id }}</span>
              <span class="palette-label">{{ option.label }}</span>
            </span>
            @if (settings.locale() === option.id) {
              <mat-icon class="app-menu-check" aria-hidden="true">check</mat-icon>
            }
          </span>
        </button>
      }
    </mat-menu>

    <!-- Palette selector -->
    <button
      #paletteTrigger="matMenuTrigger"
      mat-icon-button
      type="button"
      [matMenuTriggerFor]="paletteMenu"
      i18n-matTooltip="@@common.colorPalette"
      matTooltip="Color palette"
      [matTooltipDisabled]="paletteTrigger.menuOpen"
      i18n-aria-label="@@common.colorPalette"
      aria-label="Color palette"
    >
      <mat-icon aria-hidden="true">palette</mat-icon>
    </button>

    <mat-menu #paletteMenu="matMenu" class="app-window-menu" [overlapTrigger]="false">
      <div class="menu-header" i18n="@@common.colorPalette">Color palette</div>
      <mat-divider />

      @for (option of paletteOptions(); track option.id) {
        <button
          mat-menu-item
          role="menuitemradio"
          [attr.aria-checked]="settings.palette() === option.id"
          [class.active-menu-item]="settings.palette() === option.id"
          (click)="onSelectPalette(option.id)"
        >
          <span class="app-menu-item-row">
            <span class="app-menu-item-left">
              <span
                class="palette-swatch"
                aria-hidden="true"
                [style.background-color]="option.swatch"
              ></span>
              <span class="palette-label">{{ option.label }}</span>
            </span>
            @if (settings.palette() === option.id) {
              <mat-icon class="app-menu-check" aria-hidden="true">check</mat-icon>
            }
          </span>
        </button>
      }
    </mat-menu>

    <!-- Theme cycle trigger (system / light / dark) -->
    <button
      #themeTooltip="matTooltip"
      mat-icon-button
      type="button"
      (click)="onToggleTheme(themeTooltip)"
      [matTooltip]="nextThemeLabel()"
      [attr.aria-label]="nextThemeLabel()"
    >
      <mat-icon aria-hidden="true">{{ currentThemeIcon() }}</mat-icon>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppearanceComponent {
  protected readonly settings: SettingsFacade = inject(SettingsStore);

  /** Localized UI language options synchronized with active {@link SettingsFacade.locale}. */
  protected readonly localeOptions = computed(() => {
    this.settings.locale();
    return getLocaleOptions();
  });

  /** Localized color palette options synchronized with active {@link SettingsFacade.locale}. */
  protected readonly paletteOptions = computed(() => {
    this.settings.locale();
    return getPaletteOptions();
  });

  /**
   * Material icon name corresponding to the active theme mode.
   */
  protected readonly currentThemeIcon = computed(
    () => getThemeOptions().find((option) => option.id === this.settings.theme())!.icon,
  );

  /**
   * Localized accessible label and tooltip describing the next theme in the cycle.
   */
  protected readonly nextThemeLabel = computed(() => {
    switch (this.settings.nextTheme()) {
      case 'light':
        return $localize`:@@shared.switchToLightMode:Switch to light mode`;
      case 'dark':
        return $localize`:@@shared.switchToDarkMode:Switch to dark mode`;
      case 'system':
        return $localize`:@@shared.switchToSystemMode:Switch to system mode`;
    }
  });

  /**
   * Updates the active UI language.
   *
   * @param locale Selected UI locale identifier.
   */
  protected onSelectLocale(locale: AppLocale): void {
    this.settings.setLocale(locale);
  }

  /**
   * Cycles the active theme and refreshes the tooltip so the updated action label remains visible.
   *
   * @param tooltip Reference to the button's Material tooltip directive.
   */
  protected onToggleTheme(tooltip: MatTooltip): void {
    this.settings.toggleTheme();
    queueMicrotask(() => tooltip.show(0));
  }

  /**
   * Updates the selected application color palette.
   *
   * @param paletteId Selected color palette identifier.
   */
  protected onSelectPalette(paletteId: Palette): void {
    this.settings.setPalette(paletteId);
  }
}
