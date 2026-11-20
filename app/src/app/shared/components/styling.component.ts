/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatTooltip, MatTooltipModule } from '@angular/material/tooltip';
import { PaletteOptions, Theme } from '@core/stores/features/styling.feature';
import { PreferencesStore } from '@core/stores/preferences.store';
import { MenuComponent } from '@shared/components/menu.component';

/**
 * Combined component to toggle application visual theme and select color palette
 * through the active preferences store.
 */
@Component({
  selector: 'app-appearance-toggle',
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MatTooltipModule, MenuComponent],
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 4px;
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
    @let activePrefs = preferencesStore.activeStore();

    <!-- Palette selector -->
    <button
      #paletteTrigger="matMenuTrigger"
      mat-icon-button
      type="button"
      [matMenuTriggerFor]="paletteMenu.menu()"
      i18n-matTooltip
      matTooltip="Color palette"
      [matTooltipDisabled]="paletteTrigger.menuOpen"
      i18n-aria-label
      aria-label="Color palette"
    >
      <mat-icon aria-hidden="true">palette</mat-icon>
    </button>

    <app-menu #paletteMenu i18n-title title="Color palette">
      @for (option of paletteOptions; track option.id) {
        <button
          mat-menu-item
          role="menuitemradio"
          [attr.aria-checked]="activePrefs.palette() === option.id"
          [class.active-menu-item]="activePrefs.palette() === option.id"
          (click)="activePrefs.setPalette(option.id)"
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
            @if (activePrefs.palette() === option.id) {
              <mat-icon class="app-menu-check" aria-hidden="true">check</mat-icon>
            }
          </span>
        </button>
      }
    </app-menu>

    <!-- Theme cycle trigger (system / light / dark) -->
    <button
      #themeTooltip="matTooltip"
      mat-icon-button
      type="button"
      (click)="onToggleTheme(themeTooltip)"
      [matTooltip]="nextThemeLabel()"
      [attr.aria-label]="nextThemeLabel()"
    >
      <mat-icon aria-hidden="true">{{ themeIcons[activePrefs.theme()] }}</mat-icon>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StylingComponent {
  protected readonly preferencesStore = inject(PreferencesStore);
  protected readonly paletteOptions = PaletteOptions;

  protected readonly themeIcons: Record<Theme, string> = {
    system: 'brightness_auto',
    light: 'light_mode',
    dark: 'dark_mode',
  };

  /**
   * Localized accessible label and tooltip describing the next theme in the cycle.
   */
  protected readonly nextThemeLabel = computed(() => {
    switch (this.preferencesStore.activeStore().nextTheme()) {
      case 'light':
        return $localize`Switch to light mode`;
      case 'dark':
        return $localize`Switch to dark mode`;
      case 'system':
        return $localize`Switch to system mode`;
    }
  });

  /**
   * Cycles the active theme and refreshes the tooltip so the updated action label remains visible.
   *
   * @param tooltip Reference to the button's Material tooltip directive.
   */
  protected onToggleTheme(tooltip: MatTooltip): void {
    this.preferencesStore.activeStore().toggleTheme();
    queueMicrotask(() => tooltip.show(0));
  }
}
