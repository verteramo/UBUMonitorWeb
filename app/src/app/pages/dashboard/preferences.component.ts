/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { UserPreferencesStore } from '@core/stores/user-preferences.store';
import { PaletteOptions } from '@core/utils/styling.utils';
import { ModalWindowComponent } from '@shared/components/modal-window.component';

/**
 * Application preferences dialog for configuring theme, color palette, and display language.
 */
@Component({
  selector: 'app-preferences',
  standalone: true,
  imports: [ModalWindowComponent, MatFormFieldModule, MatSelectModule],
  styles: `
    .preferences-section {
      display: flex;
      flex-direction: column;
      width: 100%;
    }

    .fields-group {
      gap: 14px;
      padding: 14px;
    }
  `,
  template: `
    <app-modal-window i18n-title title="Preferences" icon="tune">
      <section class="preferences-section">
        <h3 class="app-section-label" i18n>Appearance</h3>

        <div class="app-card fields-group">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="app-compact-field">
            <mat-label i18n>Theme</mat-label>
            <mat-select
              [value]="preferencesStore.theme()"
              (selectionChange)="preferencesStore.setTheme($event.value)"
            >
              <mat-option value="system" i18n>System</mat-option>
              <mat-option value="light" i18n>Light</mat-option>
              <mat-option value="dark" i18n>Dark</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="app-compact-field">
            <mat-label i18n>Palette</mat-label>
            <mat-select
              [value]="preferencesStore.palette()"
              (selectionChange)="preferencesStore.setPalette($event.value)"
            >
              @for (palette of palettes; track palette.id) {
                <mat-option [value]="palette.id">{{ palette.label }}</mat-option>
              }
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="app-compact-field">
            <mat-label i18n>Language</mat-label>
            <mat-select
              [value]="preferencesStore.language()"
              (selectionChange)="preferencesStore.setLanguage($event.value)"
            >
              <mat-option value="en">English</mat-option>
              <mat-option value="es">Español</mat-option>
            </mat-select>
          </mat-form-field>
        </div>
      </section>
    </app-modal-window>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreferencesComponent {
  /** Store managing persistent user appearance and locale preferences. */
  readonly preferencesStore = inject(UserPreferencesStore);

  /** Available application color palette definitions. */
  protected readonly palettes = PaletteOptions;
}
