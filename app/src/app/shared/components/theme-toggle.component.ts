/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { Component, computed, inject, Injector, Signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Theme } from '@core/models/theme';
import { SessionStore } from '@core/stores/session.store';
import { SystemPreferencesStore } from '@core/stores/system-preferences.store';
import { UserPreferencesStore } from '@core/stores/user-preferences.store';

interface PreferencesStore {
  theme: Signal<Theme>;
  nextTheme: Signal<Theme>;
  toggleTheme: () => void;
}

/**
 * Button component to cycle the application visual theme.
 */
@Component({
  selector: 'app-theme-toggle',
  imports: [MatButtonModule, MatIconModule],
  template: `
    <button
      mat-icon-button
      (click)="prefsStore().toggleTheme()"
      title="Switch to {{ prefsStore().nextTheme() }} mode"
    >
      <mat-icon>{{ icons[prefsStore().theme()] }}</mat-icon>
    </button>
  `,
})
export class ThemeToggleComponent {
  private readonly injector = inject(Injector);
  private readonly sessionStore = inject(SessionStore);
  private readonly systemPrefsStore = inject(SystemPreferencesStore);

  protected readonly prefsStore = computed<PreferencesStore>(() => {
    if (this.sessionStore.user() != null) {
      return this.injector.get(UserPreferencesStore);
    }

    return this.systemPrefsStore;
  });

  /**
   * Material icons associated with each visual theme.
   */
  readonly icons = {
    system: 'brightness_auto',
    light: 'light_mode',
    dark: 'dark_mode',
  };
}
