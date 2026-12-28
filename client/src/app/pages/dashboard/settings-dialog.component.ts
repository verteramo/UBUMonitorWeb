/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { MatTooltipModule } from '@angular/material/tooltip';
import { SettingsUserStore } from '@core/settings/settings-user.store';
import {
  AppLocale,
  Palette,
  Theme,
  getLocaleOptions,
  getPaletteOptions,
  getThemeOptions,
} from '@core/settings/settings.model';
import { ModalWindowComponent } from '@shared/dialogs/modal-window.component';
import {
  DEFAULT_SHORTCUTS,
  ShortcutAction,
  ShortcutConfig,
  formatShortcut,
  getShortcutDescriptors,
} from '@shared/utils/shortcut.util';

/**
 * Application settings dialog for configuring authenticated user theme, color palette,
 * display language, and keyboard shortcuts via {@link SettingsUserStore}.
 */
@Component({
  selector: 'app-settings',
  imports: [
    ModalWindowComponent,
    MatFormFieldModule,
    MatSelectModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
  ],
  styles: `
    .settings-grid {
      columns: 2 380px;
      column-gap: 20px;
    }

    .settings-section {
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
    <app-modal-window i18n-title="@@dashboard.settings" title="Settings" icon="settings">
      <div class="settings-grid">
        <section class="settings-section">
          <h3 class="app-section-label" i18n="@@dashboard.appearance">Appearance</h3>

          <div class="app-card fields-group">
            <mat-form-field
              appearance="outline"
              subscriptSizing="dynamic"
              class="app-compact-field"
            >
              <mat-label i18n="@@dashboard.theme">Theme</mat-label>
              <mat-select
                [value]="settings.theme()"
                (selectionChange)="onThemeChange($event.value)"
              >
                @for (theme of themes(); track theme.id) {
                  <mat-option [value]="theme.id">{{ theme.label }}</mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field
              appearance="outline"
              subscriptSizing="dynamic"
              class="app-compact-field"
            >
              <mat-label i18n="@@dashboard.palette">Palette</mat-label>
              <mat-select
                [value]="settings.palette()"
                (selectionChange)="onPaletteChange($event.value)"
              >
                @for (palette of palettes(); track palette.id) {
                  <mat-option [value]="palette.id">{{ palette.label }}</mat-option>
                }
              </mat-select>
            </mat-form-field>

            <mat-form-field
              appearance="outline"
              subscriptSizing="dynamic"
              class="app-compact-field"
            >
              <mat-label i18n="@@common.language">Language</mat-label>
              <mat-select
                [value]="settings.locale()"
                (selectionChange)="onLanguageChange($event.value)"
              >
                @for (option of locales(); track option.id) {
                  <mat-option [value]="option.id">{{ option.label }}</mat-option>
                }
              </mat-select>
            </mat-form-field>
          </div>
        </section>

        <section class="settings-section">
          <h3 class="app-section-label" i18n="@@dashboard.shortcuts">Shortcuts</h3>

          <div class="app-card shortcuts-list">
            <div class="shortcuts-body">
              @for (item of shortcutDescriptors(); track item.id) {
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
                      [matTooltip]="
                        recordingAction() === item.id ? pressKeyMsg() : clickToChangeMsg()
                      "
                      (click)="onStartRecording(item.id)"
                      (keydown)="onRecordKeyDown($event, item.id)"
                    >
                      {{
                        recordingAction() === item.id
                          ? pressKeyLabel()
                          : getShortcutDisplay(item.id)
                      }}
                    </button>

                    <button
                      type="button"
                      class="btn-reset-shortcut"
                      i18n-matTooltip="@@dashboard.resetToDefault"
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
                (click)="onResetAllShortcuts()"
              >
                <span i18n="@@dashboard.resetShortcuts">Reset shortcuts</span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </app-modal-window>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsDialogComponent {
  protected readonly settings = inject(SettingsUserStore);

  /** Localized application theme mode definitions synchronized with active locale. */
  protected readonly themes = computed(() => {
    this.settings.locale();
    return getThemeOptions();
  });

  /** Localized application color palette definitions synchronized with active locale. */
  protected readonly palettes = computed(() => {
    this.settings.locale();
    return getPaletteOptions();
  });

  /** Localized application UI language definitions synchronized with active locale. */
  protected readonly locales = computed(() => {
    this.settings.locale();
    return getLocaleOptions();
  });

  /** Localized descriptors of configurable shortcut actions synchronized with active locale. */
  protected readonly shortcutDescriptors = computed(() => {
    this.settings.locale();
    return getShortcutDescriptors();
  });

  /** Action currently being remapped by user keypress, or null when idle. */
  protected readonly recordingAction = signal<ShortcutAction | null>(null);

  protected readonly pressKeyLabel = computed(() => {
    this.settings.locale();
    return $localize`:@@dashboard.pressKeys:Press keys...`;
  });

  protected readonly pressKeyMsg = computed(() => {
    this.settings.locale();
    return $localize`:@@dashboard.pressDesiredShortcutCombination:Press desired shortcut combination`;
  });

  protected readonly clickToChangeMsg = computed(() => {
    this.settings.locale();
    return $localize`:@@dashboard.clickToChangeShortcut:Click to change shortcut`;
  });

  /**
   * Formats the active keybinding label for the requested shortcut action.
   *
   * @param action Target shortcut action identifier.
   * @returns Human-readable shortcut combination string.
   */
  protected getShortcutDisplay(action: ShortcutAction): string {
    const config = this.settings.shortcuts()?.[action] ?? DEFAULT_SHORTCUTS[action];
    return formatShortcut(config);
  }

  /**
   * Enters keybinding capture mode for the specified shortcut action.
   *
   * @param action Target shortcut action identifier.
   */
  protected onStartRecording(action: ShortcutAction): void {
    this.recordingAction.set(action);
  }

  /**
   * Captures a keyboard combination and persists it into {@link SettingsUserStore}.
   *
   * @param event Keyboard event triggered while recording.
   * @param action Target shortcut action identifier.
   */
  protected onRecordKeyDown(event: KeyboardEvent, action: ShortcutAction): void {
    if (this.recordingAction() !== action) {
      return;
    }

    if (['Control', 'Shift', 'Alt', 'Meta'].includes(event.key)) {
      return;
    }

    event.preventDefault();
    event.stopPropagation();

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

    this.settings.setShortcut(action, newConfig);
    this.recordingAction.set(null);
  }

  /**
   * Restores a single shortcut action to its default keybinding.
   *
   * @param action Target shortcut action identifier.
   */
  protected onResetSingleShortcut(action: ShortcutAction): void {
    this.settings.setShortcut(action, DEFAULT_SHORTCUTS[action]);
    if (this.recordingAction() === action) {
      this.recordingAction.set(null);
    }
  }

  /**
   * Restores all shortcut actions to {@link DEFAULT_SHORTCUTS}.
   */
  protected onResetAllShortcuts(): void {
    this.settings.resetShortcuts();
    this.recordingAction.set(null);
  }

  /**
   * Updates the active user theme mode.
   *
   * @param theme Target theme mode.
   */
  protected onThemeChange(theme: Theme): void {
    this.settings.setTheme(theme);
  }

  /**
   * Updates the active user color palette.
   *
   * @param palette Target color palette identifier.
   */
  protected onPaletteChange(palette: Palette): void {
    this.settings.setPalette(palette);
  }

  /**
   * Updates the active user UI language.
   *
   * @param locale Target UI locale identifier.
   */
  protected onLanguageChange(locale: AppLocale): void {
    this.settings.setLocale(locale);
  }
}
