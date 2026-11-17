/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { PreferencesStore } from '@core/stores/prefereces.store';
import { PaletteOptions, Theme } from '@core/utils/style.utils';
import { MenuComponent } from '@shared/components/menu.component';

/**
 * Combined component to toggle application visual theme and select color palette.
 */
@Component({
  selector: 'app-appearance-toggle',
  standalone: true,
  imports: [MatButtonModule, MatIconModule, MatMenuModule, MenuComponent],
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .palette-row {
      display: flex;
      align-items: center;
      gap: 8px;
      width: 100%;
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

    .check-icon {
      font-size: 16px !important;
      width: 16px !important;
      height: 16px !important;
      margin: 0 !important;
      color: var(--mat-sys-primary) !important;
      flex-shrink: 0;
    }
  `,
  template: `
    <!-- Palette button -->
    <button
      mat-icon-button
      [matMenuTriggerFor]="paletteMenu.menu()"
      i18n-title
      title="Color palette"
    >
      <mat-icon>palette</mat-icon>
    </button>

    <app-menu #paletteMenu i18n-title title="Color palette">
      @for (option of paletteOptions; track option.id) {
        <button mat-menu-item (click)="preferencesStore.setPalette(option.id)">
          <span class="palette-row">
            <span class="palette-swatch" [style.background-color]="option.swatch"></span>
            <span class="palette-label">{{ option.label }}</span>
            <mat-icon class="check-icon">
              {{ preferencesStore.palette() === option.id ? 'check' : '' }}
            </mat-icon>
          </span>
        </button>
      }
    </app-menu>

    <!-- Theme button (dark/light/system) -->
    <button
      mat-icon-button
      (click)="preferencesStore.toggleTheme()"
      title="Switch to {{ preferencesStore.nextTheme() }} mode"
    >
      <mat-icon>{{ themeIcons[preferencesStore.theme()] }}</mat-icon>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AppearanceToggleComponent {
  protected readonly preferencesStore = inject(PreferencesStore);
  protected readonly paletteOptions = PaletteOptions;

  protected readonly themeIcons: Record<Theme, string> = {
    system: 'brightness_auto',
    light: 'light_mode',
    dark: 'dark_mode',
  };
}
