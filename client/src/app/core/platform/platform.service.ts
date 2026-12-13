/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn } from '@angular/common/http';
import {
  EnvironmentProviders,
  Provider,
  inject,
  makeEnvironmentProviders,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { SessionStore } from '@core/stores/session.store';
import { Observable, distinctUntilChanged, filter } from 'rxjs';

/**
 * Platform runtime abstraction decoupling application domain logic from the
 * underlying host environment (PWA browser vs. Tauri desktop shell).
 */
export abstract class PlatformService {
  /**
   * URL scheme registered for incoming platform deep-link callbacks
   * (e.g., `web+ubumonitorweb` or `ubumonitorweb`).
   */
  abstract readonly scheme: string;

  /**
   * Pending single-use deep-link URI captured from an OS callback or protocol handler.
   */
  private readonly _pendingDeepLink = signal<string | null>(null);

  /**
   * Read-only reactive signal exposing any pending deep-link URI awaiting consumption.
   */
  readonly pendingDeepLink = this._pendingDeepLink.asReadonly();

  /**
   * Platform-specific HTTP interceptors prepended to the application HTTP pipeline.
   */
  get interceptors(): HttpInterceptorFn[] {
    return [];
  }

  /**
   * Platform-specific Angular providers and initializers registered at bootstrap.
   */
  get providers(): Array<Provider | EnvironmentProviders> {
    return [];
  }

  /**
   * Packages this platform instance and all its declared providers into
   * Angular {@link EnvironmentProviders} for application bootstrap.
   */
  asEnvironmentProviders(): EnvironmentProviders {
    return makeEnvironmentProviders([
      { provide: PlatformService, useValue: this },
      ...this.providers,
    ]);
  }

  /**
   * Atomically reads and clears the pending deep-link URI so it cannot be re-consumed.
   *
   * @returns The pending deep-link URI string, or `null` if none is available.
   */
  consumePendingDeepLink(): string | null {
    const link = untracked(() => this._pendingDeepLink());
    if (link !== null) {
      this._pendingDeepLink.set(null);
    }
    return link;
  }

  /**
   * Registers root-level runtime hooks (such as global deep-link capture
   * and platform-specific DOM listeners). Must be invoked within the root component's
   * injection context.
   */
  initialize(): void {
    const router = inject(Router);
    const sessionStore = inject(SessionStore);

    this.deepLinks$()
      .pipe(takeUntilDestroyed())
      .subscribe((link) => {
        this._pendingDeepLink.set(link);

        if (!router.url.startsWith('/login')) {
          sessionStore.reset();
          void router.navigate(['/login'], { replaceUrl: true });
        }
      });
  }

  /**
   * Opens an external URL in the system browser (desktop) or current window (PWA).
   *
   * @param url Target external URL.
   */
  abstract openExternalUrl(url: string): Promise<void>;

  /**
   * Emits raw deep-link callback URIs captured by the active platform mechanism.
   *
   * @returns Observable stream of raw callback URIs.
   */
  protected abstract incomingLinks$(): Observable<string>;

  /**
   * Emits distinct, non-empty deep-link URIs captured from the host platform.
   *
   * @returns Observable stream of normalized deep-link URIs.
   */
  deepLinks$(): Observable<string> {
    return this.incomingLinks$().pipe(
      filter((link): link is string => typeof link === 'string' && link.length > 0),
      distinctUntilChanged(),
    );
  }
}
