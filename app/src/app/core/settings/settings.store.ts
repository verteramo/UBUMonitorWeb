/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { DOCUMENT } from '@angular/common';
import {
  DestroyRef,
  Injector,
  Service,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { SessionStore } from '@core/stores/session.store';
import { SystemSettingsStore } from '@core/stores/system-settings.store';
import { UserSettingsStore } from '@core/stores/user-settings.store';
import { AppLocale, Palette, Theme } from './settings.model';
import { applyRuntimeTranslations, resolveDocumentLocale } from './settings.runtime';

const RELOAD_GUARD_KEY = 'ubumonitor.locale.reloading';

/**
 * Unified reactive facade delegating UI settings state and mutations to
 * {@link UserSettingsStore} when authenticated, or {@link SystemSettingsStore} otherwise.
 */
@Service()
export class SettingsStore {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly session = inject(SessionStore);
  private readonly systemSettings = inject(SystemSettingsStore);

  private readonly prefersDarkScheme = signal(false);

  private readonly active = computed(() =>
    this.session.user() ? this.injector.get(UserSettingsStore) : this.systemSettings,
  );

  readonly locale = computed(() => this.active().locale());
  readonly theme = computed(() => this.active().theme());
  readonly nextTheme = computed(() => this.active().nextTheme());
  readonly palette = computed(() => this.active().palette());

  /** Resolved dark-mode flag taking `'system'` preference into account. */
  readonly isDarkTheme = computed(() => {
    const current = this.theme();
    return current === 'dark' || (current === 'system' && this.prefersDarkScheme());
  });

  constructor() {
    sessionStorage.removeItem(RELOAD_GUARD_KEY);

    effect(() => {
      const targetLocale = this.locale();
      const docLocale = resolveDocumentLocale();

      if (targetLocale !== docLocale) {
        untracked(() => {
          if (sessionStorage.getItem(RELOAD_GUARD_KEY) === targetLocale) {
            return;
          }
          sessionStorage.setItem(RELOAD_GUARD_KEY, targetLocale);
          applyRuntimeTranslations(targetLocale);
          this.document.defaultView?.location.reload();
        });
      }
    });

    const mediaQuery = this.document.defaultView?.matchMedia?.('(prefers-color-scheme: dark)');
    if (!mediaQuery) return;

    this.prefersDarkScheme.set(mediaQuery.matches);
    const onChange = (event: MediaQueryListEvent): void => {
      this.prefersDarkScheme.set(event.matches);
    };

    mediaQuery.addEventListener('change', onChange);
    this.destroyRef.onDestroy(() => mediaQuery.removeEventListener('change', onChange));
  }

  setLocale(locale: AppLocale): void {
    this.active().setLocale(locale);
  }

  toggleTheme(): void {
    this.active().toggleTheme();
  }

  setTheme(theme: Theme): void {
    this.active().setTheme(theme);
  }

  setPalette(palette: Palette): void {
    this.active().setPalette(palette);
  }
}
