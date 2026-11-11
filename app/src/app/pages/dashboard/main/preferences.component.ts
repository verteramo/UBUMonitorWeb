/*
 * Este fichero forma parte de UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { UserPreferencesStore } from '@core/stores/user-preferences.store';

@Component({
  selector: 'app-preferences',
  standalone: true,
  imports: [MatDialogModule, MatButtonModule, MatFormFieldModule, MatSelectModule, MatInputModule],
  styles: `
    .preferences-content {
      display: flex;
      flex-direction: column;
      padding-top: 10px !important;
      overflow-x: hidden;
    }

    .preferences-container {
      display: flex;
      flex-direction: column;
      gap: 20px;
      max-width: 320px;
      width: 100%;
    }

    .preferences-section {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .section-title {
      margin: 0 0 4px 0;
      font-size: 12px;
      font-weight: 700;
      color: var(--mat-sys-primary);
      text-transform: uppercase;
      letter-spacing: 0.8px;
    }

    /* Sobrescribir variables de Material para hacer los campos ultra-compactos */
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
    <h2 mat-dialog-title i18n>Preferences</h2>

    <mat-dialog-content class="preferences-content">
      <div class="preferences-container">
        <!-- SECCIÓN: APPEARANCE -->
        <div class="preferences-section">
          <h3 class="section-title" i18n>Appearance</h3>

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
            <mat-label i18n>Language</mat-label>
            <mat-select
              [value]="preferencesStore.language()"
              (selectionChange)="preferencesStore.setLanguage($event.value)"
            >
              <mat-option value="en">English</mat-option>
              <mat-option value="es">Español</mat-option>
            </mat-select>
          </mat-form-field>

          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="compact-field">
            <mat-label i18n>Toolbar Style</mat-label>
            <mat-select
              [value]="preferencesStore.toolbarStyle()"
              (selectionChange)="preferencesStore.setToolbarStyle($event.value)"
            >
              <mat-option value="icon" i18n>Icons only</mat-option>
              <mat-option value="text" i18n>Text only</mat-option>
              <mat-option value="both" i18n>Icons and Text</mat-option>
            </mat-select>
          </mat-form-field>
        </div>

        <!-- SECCIÓN: ADVANCED -->
        <div class="preferences-section">
          <h3 class="section-title" i18n>Advanced</h3>

          <mat-form-field appearance="outline" subscriptSizing="dynamic" class="compact-field">
            <mat-label i18n>Autosave Delay (ms)</mat-label>
            <input
              matInput
              type="number"
              [value]="preferencesStore.autosaveDelayMs()"
              (input)="onAutosaveChange($event)"
            />
          </mat-form-field>
        </div>
      </div>
    </mat-dialog-content>

    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close i18n>Close</button>
    </mat-dialog-actions>
  `,
})
export class PreferencesComponent {
  readonly preferencesStore = inject(UserPreferencesStore);

  onAutosaveChange(event: Event): void {
    const value = Number((event.target as HTMLInputElement).value);
    if (!isNaN(value)) {
      this.preferencesStore.setAutosaveDelayMs(value);
    }
  }
}
