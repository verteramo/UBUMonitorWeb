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
 * File format descriptor used by native platform save/open dialogs.
 */
export type PlatformFileFilter = {
  /** Human-readable format label displayed in the native file picker (e.g. `'CSV'`, `'PNG'`). */
  readonly label: string;
  /** File extension without leading dot (e.g. `'csv'`, `'json'`, `'png'`, `'jpg'`, `'webp'`). */
  readonly extension: string;
  /** Associated MIME type (e.g. `'text/csv'`, `'application/json'`, `'image/png'`). */
  readonly mimeType: `${string}/${string}`;
};

/**
 * Options passed to {@link PlatformService.saveFile}.
 */
export type PlatformSaveFileOptions = {
  /** Base filename without extension (e.g. `'72_20261214171700_TABLE_LOG'`). */
  readonly suggestedName: string;
  /** Ordered list of selectable file formats; the first entry acts as the default fallback. */
  readonly filters: readonly [PlatformFileFilter, ...PlatformFileFilter[]];
  /**
   * Lazy payload factory invoked once the user confirms the target file format/extension
   * in the native save dialog.
   */
  readonly createContent: (selectedExtension: string) => Promise<Blob | string> | Blob | string;
};

/**
 * Options passed to {@link PlatformService.openTextFile}.
 */
export type PlatformOpenFileOptions = {
  /** Allowed file format filters for the open dialog. */
  readonly filters?: readonly PlatformFileFilter[];
};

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
   * Validates that {@link url} uses an allowed HTTP(S) scheme and opens it in the
   * system browser (desktop) or a new tab (PWA). Silently ignores invalid or
   * disallowed URLs.
   *
   * @param url Target external URL.
   */
  async openExternalUrl(url: string): Promise<void> {
    const parsedUrl = parseAllowedExternalUrl(url);
    if (!parsedUrl) return;

    await this.openValidatedExternalUrl(parsedUrl.href);
  }

  /**
   * Prompts the user to save a file with selectable format filters and writes the generated
   * payload to the chosen destination. Silently resolves if the user cancels the dialog.
   *
   * @param options Save dialog configuration and lazy payload generator.
   */
  abstract saveFile(options: PlatformSaveFileOptions): Promise<void>;

  /**
   * Prompts the user to select a single local file and reads its UTF-8 text contents.
   * Returns `null` if the user cancels the dialog.
   *
   * @param options Optional file format filters.
   * @returns File UTF-8 text contents, or `null` if cancelled.
   */
  abstract openTextFile(options?: PlatformOpenFileOptions): Promise<string | null>;

  /**
   * Copies an image {@link Blob} to the system clipboard.
   *
   * @param blob Image payload to copy (defaults to `image/png`).
   */
  async copyImageToClipboard(blob: Blob): Promise<void> {
    await navigator.clipboard.write([new ClipboardItem({ [blob.type || 'image/png']: blob })]);
  }

  /**
   * Platform-specific implementation that opens a pre-validated HTTP(S) URL.
   *
   * @param url Normalized HTTP(S) URL.
   */
  protected abstract openValidatedExternalUrl(url: string): Promise<void>;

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

/**
 * Parses {@link url} and returns it only when its protocol is `http:` or `https:`.
 *
 * @param url Candidate external URL string.
 * @returns Validated {@link URL} instance, or `null` if malformed or disallowed.
 */
function parseAllowedExternalUrl(url: string): URL | null {
  try {
    const parsedUrl = new URL(url);
    if (parsedUrl.protocol !== 'http:' && parsedUrl.protocol !== 'https:') {
      return null;
    }
    return parsedUrl;
  } catch {
    return null;
  }
}

/**
 * Extracts the lowercase file extension (without dot) from a filename or path,
 * falling back to {@link fallbackExtension} when none is present.
 *
 * @param filename Target filename or path.
 * @param fallbackExtension Default extension without dot.
 * @returns Normalized lowercase file extension.
 */
export function resolveFileExtension(filename: string, fallbackExtension: string): string {
  const dotIndex = filename.lastIndexOf('.');
  if (dotIndex <= 0 || dotIndex === filename.length - 1) {
    return fallbackExtension.toLowerCase();
  }
  return filename.slice(dotIndex + 1).toLowerCase();
}
