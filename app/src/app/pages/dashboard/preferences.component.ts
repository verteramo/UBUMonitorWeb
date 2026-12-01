/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AppLocale } from '@core/services/locale.service';
import {
  LocaleOptions,
  Palette,
  PaletteOptions,
  Theme,
} from '@core/stores/features/styling.feature';
import { UserStorageStore } from '@core/stores/user-storage.store';
import { ModalWindowComponent } from '@shared/components/modal-window.component';
import {
  DEFAULT_SHORTCUTS,
  formatShortcut,
  SHORTCUT_DESCRIPTORS,
  ShortcutAction,
  ShortcutConfig,
} from '@shared/utils/shortcut.util';

/**
 * Application preferences dialog for configuring theme, color palette, display language, and shortcuts.
 */
@Component({
  selector: 'app-preferences',
  standalone: true,
  imports: [
    ModalWindowComponent,
    MatFormFieldModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
  ],
  styles: `
    .prefs-grid {
      columns: 2 380px;
      column-gap: 20px;
    }

    .preferences-section {
      display: flex;
      flex-direction: column;
      break-inside: avoid;
      margin-bottom: 20px;

      &:last-child {
        margin-bottom: 0;
      }
    }

    .section-header-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      margin-bottom: 6px;
    }

    .fields-group {
      gap: 14px;
      padding: 14px;
    }

    .shortcuts-list {
      display: flex;
      flex-direction: column;
      gap: 0;
      padding: 0;
    }

    .shortcuts-body {
      display: flex;
      flex-direction: column;
      gap: 8px;
      padding: 12px 14px;
    }

    .shortcuts-footer {
      display: flex;
      justify-content: flex-end;
      padding: 8px 14px 12px;
      border-top: 1px solid var(--mat-sys-outline-variant);
    }

    .shortcut-row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 6px 0;
      border-bottom: 1px solid var(--mat-sys-outline-variant);

      &:last-child {
        border-bottom: none;
      }
    }

    .shortcut-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .shortcut-title {
      font-size: 13.5px;
      font-weight: 500;
      color: var(--mat-sys-on-surface);
    }

    .shortcut-desc {
      font-size: 11.5px;
      color: var(--mat-sys-on-surface-variant);
    }

    .shortcut-actions {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .key-badge {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-width: 72px;
      padding: 4px 10px;
      font-size: 12px;
      font-family: monospace;
      font-weight: 600;
      border-radius: var(--app-radius-sm, 4px);
      background-color: var(--mat-sys-surface-container);
      color: var(--mat-sys-on-surface);
      border: 1px solid var(--mat-sys-outline-variant);
      cursor: pointer;
      user-select: none;
      transition: all 140ms ease;

      &:hover {
        background-color: var(--mat-sys-surface-container-high);
      }

      &.recording {
        background-color: var(--mat-sys-primary-container);
        color: var(--mat-sys-on-primary-container);
        border-color: var(--mat-sys-primary);
        animation: pulse 1.2s infinite ease-in-out;
      }
    }

    @keyframes pulse {
      0%,
      100% {
        opacity: 1;
      }
      50% {
        opacity: 0.65;
      }
    }

    .btn-reset-shortcut {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      width: 28px;
      height: 28px;
      padding: 0;
      border: none;
      background: transparent;
      color: var(--mat-sys-on-surface-variant);
      border-radius: var(--app-radius-sm, 4px);
      cursor: pointer;

      mat-icon {
        font-size: 16px;
        width: 16px;
        height: 16px;
      }

      &:hover {
        background-color: var(--mat-sys-surface-container);
        color: var(--mat-sys-on-surface);
      }
    }
  `,
  template: `
    <app-modal-window i18n-title title="Preferences" icon="tune">
      <div class="prefs-grid">
        <section class="preferences-section">
          <h3 class="app-section-label" i18n>Appearance</h3>

          <div class="app-card fields-group">
            <mat-form-field
              appearance="outline"
              subscriptSizing="dynamic"
              class="app-compact-field"
            >
              <mat-label i18n>Theme</mat-label>
              <mat-select
                [value]="userStorageStore.theme()"
                (selectionChange)="onThemeChange($event.value)"
              >
                <mat-option value="system" i18n>System</mat-option>
                <mat-option value="light" i18n>Light</mat-option>
                <mat-option value="dark" i18n>Dark</mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field
              appearance="outline"
              subscriptSizing="dynamic"
              class="app-compact-field"
            >
              <mat-label i18n>Palette</mat-label>
              <mat-select
                [value]="userStorageStore.palette()"
                (selectionChange)="onPaletteChange($event.value)"
              >
                @for (palette of palettes; track palette.id) {
                  <mat-option [value]="palette.id">{{ palette.label }}</mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field
              appearance="outline"
              subscriptSizing="dynamic"
              class="app-compact-field"
            >
              <mat-label i18n>Language</mat-label>
              <mat-select
                [value]="userStorageStore.locale()"
                (selectionChange)="onLanguageChange($event.value)"
              >
                @for (option of locales; track option.id) {
                  <mat-option [value]="option.id">{{ option.label }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
        </section>

        <section class="preferences-section">
          <h3 class="app-section-label" i18n>Shortcuts</h3>

          <div class="app-card shortcuts-list">
            <div class="shortcuts-body">
              @for (item of shortcutDescriptors; track item.id) {
                <div class="shortcut-row">
                  <div class="shortcut-info">
                    <span class="shortcut-title">{{ item.label }}</span>
                    <span class="shortcut-desc">{{ item.description }}</span>
                  </div>

                  <div class="shortcut-actions">
                    <button
                      type="button"
                      class="key-badge"
                      [class.recording]="recordingAction() === item.id"
                      [matTooltip]="recordingAction() === item.id ? pressKeyMsg : clickToChangeMsg"
                      (click)="onStartRecording(item.id)"
                      (keydown)="onRecordKeyDown($event, item.id)"
                    >
                      {{
                        recordingAction() === item.id ? pressKeyLabel : getShortcutDisplay(item.id)
                      }}
                    </button>

                    <button
                      type="button"
                      class="btn-reset-shortcut"
                      i18n-matTooltip
                      matTooltip="Reset to default"
                      (click)="onResetSingleShortcut(item.id)"
                    >
                      <mat-icon>restart_alt</mat-icon>
                    </button>
                  </div>
                </div>
              }
            </div>

            <div class="shortcuts-footer">
              <button
                type="button"
                class="app-btn-ghost"
                style="font-size: 11px; padding: 2px 6px;"
                i18n
                (click)="onResetAllShortcuts()"
              >
                Reset shortcuts
              </button>
            </div>
          </div>
        </section>
      </div>
    </app-modal-window>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class PreferencesComponent {
  /** Store managing persistent user appearance, locale, and shortcuts preferences. */
  readonly userStorageStore = inject(UserStorageStore);

  /** Available application color palette definitions. */
  protected readonly palettes = PaletteOptions;

  /** Available application UI language definitions. */
  protected readonly locales = LocaleOptions;

  /** Descriptors of configurable shortcut actions. */
  protected readonly shortcutDescriptors = SHORTCUT_DESCRIPTORS;

  /** Action currently being remapped by user keypress, or null when idle. */
  protected readonly recordingAction = signal<ShortcutAction | null>(null);

  protected readonly pressKeyLabel = $localize`Press keys...`;
  protected readonly pressKeyMsg = $localize`Press desired shortcut combination`;
  protected readonly clickToChangeMsg = $localize`Click to change shortcut`;

  protected getShortcutDisplay(action: ShortcutAction): string {
    const config = this.userStorageStore.shortcuts()?.[action] ?? DEFAULT_SHORTCUTS[action];
    return formatShortcut(config);
  }

  protected onStartRecording(action: ShortcutAction): void {
    this.recordingAction.set(action);
  }

  protected onRecordKeyDown(event: KeyboardEvent, action: ShortcutAction): void {
    if (this.recordingAction() !== action) {
      return;
    }

    // Ignore standalone modifier presses
    if (['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

    // Escape cancels recording without remapping
    if (event.key === 'Escape') {
      this.recordingAction.set(null);
      return;
    }

    const newConfig: ShortcutConfig = {
      key: event.key,
      ctrlKey: event.ctrlKey,
      altKey: event.altKey,
      shiftKey: event.shiftKey,
    };

    this.userStorageStore.setShortcut(action, newConfig);
    this.recordingAction.set(null);
  }

  protected onResetSingleShortcut(action: ShortcutAction): void {
    this.userStorageStore.setShortcut(action, DEFAULT_SHORTCUTS[action]);
    if (this.recordingAction() === action) {
      this.recordingAction.set(null);
    }
  }

  protected onResetAllShortcuts(): void {
    this.userStorageStore.resetShortcuts();
    this.recordingAction.set(null);
  }

  /**
   * Updates the selected application visual theme.
   *
   * @param theme Theme identifier ('system', 'light', 'dark').
   */
  protected onThemeChange(theme: Theme): void {
    this.userStorageStore.setTheme(theme);
  }

  /**
   * Updates the selected application color palette.
   *
   * @param palette Palette identifier.
   */
  protected onPaletteChange(palette: Palette): void {
    this.userStorageStore.setPalette(palette);
  }

  /**
   * Updates the selected application display language.
   *
   * @param locale Locale code ('en', 'es').
   */
  protected onLanguageChange(locale: AppLocale): void {
    this.userStorageStore.setLocale(locale);
  }
}
