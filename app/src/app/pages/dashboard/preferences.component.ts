/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatSelectModule } from '@angular/material/select';
import { UserPreferencesStore } from '@core/stores/user-preferences.store';
import { PaletteOptions } from '@core/utils/style.utils';
import { ModalWindowComponent } from '@shared/components/modal-window.component';

@Component({
  selector: 'app-preferences',
  standalone: true,
  imports: [ModalWindowComponent, MatFormFieldModule, MatSelectModule],
  styles: `
    .preferences-section {
      display: flex;
      flex-direction: column;
      gap: 12px;
      width: 100%;
    }

    .section-title {
      margin: 0;
      font-size: 11px;
      font-weight: 700;
      color: var(--mat-sys-on-surface-variant);
      text-transform: uppercase;
      letter-spacing: 0.05em;
    }

    .fields-group {
      display: flex;
      flex-direction: column;
      gap: 14px;
      padding: 14px;
      background-color: var(--mat-sys-surface-container-lowest);
      border: 1px solid var(--mat-sys-outline-variant);
      border-radius: var(--app-radius);
    }

    ::ng-deep .compact-field {
      width: 100%;
      --mat-form-field-container-height: 44px;

      .mat-mdc-text-field-wrapper {
        padding: 0 12px !important;
      }

      .mat-mdc-form-field-flex {
        height: 44px !important;
        align-items: center !important;
      }

      .mat-mdc-form-field-infix {
        padding-top: 0 !important;
        padding-bottom: 0 !important;
        min-height: auto !important;
        display: flex;
        align-items: center;
      }

      label {
        top: 50% !important;
        transform: translateY(-50%) !important;
      }

      .mdc-floating-label--float-above {
        transform: translateY(-130%) scale(0.75) !important;
      }
    }
  `,
  template: `
    <app-modal-window i18n-title title="Preferences" icon="tune">
      <section class="preferences-section">
        <h3 class="section-title" i18n>Appearance</h3>

        <div class="fields-group">
          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="compact-field">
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

          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="compact-field">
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

          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="compact-field">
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
  readonly preferencesStore = inject(UserPreferencesStore);
  protected readonly palettes = PaletteOptions;
}
