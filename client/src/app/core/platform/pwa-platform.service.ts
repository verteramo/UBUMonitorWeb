/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { AppError } from '@core/interceptors/app-error';
import { SessionStore } from '@core/stores/session.store';
import { environment as env } from '@env/environment';
import { useSnack } from '@shared/composables/snack';
import { EMPTY, Observable, catchError, filter, fromEvent, map, throwError } from 'rxjs';
import {
  PlatformFileFilter,
  PlatformOpenFileOptions,
  PlatformSaveFileOptions,
  PlatformService,
  resolveFileExtension,
} from './platform.service';

/**
 * Custom query parameter carrying incoming Web Protocol Handler deep-link URIs.
 */
const WEB_PROTOCOL_PARAM = 'deep-link';

/**
 * Custom web protocol scheme prefix registered in `manifest.webmanifest`.
 */
const WEB_PROTOCOL_SCHEME = `web+${env.project.scheme}`;

/**
 * Localized notification shown when the remote backend service cannot be reached.
 */
const ERR_SERVER_UNREACHABLE = $localize`:@@core.backendServiceIsUnavailable:Backend service is unavailable. Please reload the page.`;

/**
 * Converts platform file filters into File System Access API {@link FilePickerAcceptType} entries.
 */
function toFilePickerTypes(filters: readonly PlatformFileFilter[]): FilePickerAcceptType[] {
  return filters.map((item) => {
    const extension: `.${string}` = `.${item.extension}`;
    return {
      description: item.label,
      accept: { [item.mimeType]: [extension] },
    };
  });
}

/**
 * Returns `true` when the error represents an explicit user cancellation of a native file dialog.
 */
function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === 'AbortError';
}

/**
 * Triggers a classic browser download via an ephemeral `<a download>` anchor element.
 */
function triggerAnchorDownload(filename: string, payload: Blob | string, mimeType: string): void {
  const blob =
    payload instanceof Blob ? payload : new Blob([payload], { type: `${mimeType};charset=utf-8` });
  const url = URL.createObjectURL(blob);

  try {
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = filename;
    anchor.rel = 'noopener';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}

/**
 * Progressive Web App (browser) runtime implementation.
 *
 * Uses relative same-origin API requests, standard browser tabs/navigation for external links,
 * snackbar notifications on backend unavailability, File System Access API with anchor/input
 * fallbacks for local files, and Web Protocol Handler URL query parameters for deep-link callbacks.
 */
export class PwaPlatformService extends PlatformService {
  /**
   * Custom web protocol scheme registered in `manifest.webmanifest`.
   */
  readonly scheme = WEB_PROTOCOL_SCHEME;

  /**
   * Provides an HTTP interceptor that clears active session state and notifies the user
   * when the remote backend service is unreachable.
   */
  override get interceptors(): HttpInterceptorFn[] {
    const handleServerUnreachable: HttpInterceptorFn = (req, next) => {
      const session = inject(SessionStore);
      const snack = useSnack();

      return next(req).pipe(
        catchError((error: unknown) => {
          if (error instanceof AppError && error.isServerUnreachable) {
            if (session.isAuthenticated()) {
              session.clear();
            }
            snack(ERR_SERVER_UNREACHABLE);
            return EMPTY;
          }

          return throwError(() => error);
        }),
      );
    };

    return [handleServerUnreachable];
  }

  /**
   * Saves a file via the File System Access API (`window.showSaveFilePicker`) when supported,
   * allowing the user to pick the desired format extension in the native OS dialog, or falls
   * back to an immediate browser download using the primary filter format.
   *
   * @param options Save dialog options and lazy content factory.
   */
  async saveFile(options: PlatformSaveFileOptions): Promise<void> {
    const defaultFilter = options.filters[0];

    if ('showSaveFilePicker' in window) {
      try {
        const handle = await window.showSaveFilePicker({
          suggestedName: `${options.suggestedName}.${defaultFilter.extension}`,
          types: toFilePickerTypes(options.filters),
        });
        const selectedExt = resolveFileExtension(handle.name, defaultFilter.extension);
        const payload = await options.createContent(selectedExt);
        const writable = await handle.createWritable();
        await writable.write(payload);
        await writable.close();
      } catch (error) {
        if (!isAbortError(error)) {
          throw error;
        }
      }
      return;
    }

    const payload = await options.createContent(defaultFilter.extension);
    triggerAnchorDownload(
      `${options.suggestedName}.${defaultFilter.extension}`,
      payload,
      defaultFilter.mimeType,
    );
  }

  /**
   * Opens a single local file via `window.showOpenFilePicker` when supported, falling back
   * to a hidden `<input type="file">` element on browsers without File System Access API.
   *
   * @param options Optional format filters.
   * @returns UTF-8 text contents of the selected file, or `null` if cancelled.
   */
  async openTextFile(options?: PlatformOpenFileOptions): Promise<string | null> {
    const filters = options?.filters;

    if ('showOpenFilePicker' in window) {
      try {
        const [handle] = await window.showOpenFilePicker({
          multiple: false,
          ...(filters?.length ? { types: toFilePickerTypes(filters) } : {}),
        });
        const file = await handle.getFile();
        return await file.text();
      } catch (error) {
        if (isAbortError(error)) {
          return null;
        }
        throw error;
      }
    }

    return new Promise<string | null>((resolve, reject) => {
      const input = document.createElement('input');
      input.type = 'file';
      if (filters?.length) {
        input.accept = filters.map((f) => `.${f.extension}`).join(',');
      }

      input.addEventListener(
        'change',
        () => {
          const file = input.files?.[0];
          if (!file) {
            resolve(null);
            return;
          }
          file.text().then(resolve, reject);
        },
        { once: true },
      );

      input.addEventListener('cancel', () => resolve(null), { once: true });
      input.click();
    });
  }

  /**
   * Opens a pre-validated HTTP(S) {@link url} in a new browser tab with `noopener,noreferrer` isolation.
   *
   * @param url Normalized external HTTP(S) URL to open.
   */
  protected override async openValidatedExternalUrl(url: string): Promise<void> {
    window.open(url, '_blank', 'noopener,noreferrer');
  }

  /**
   * Reads initial and `popstate`-triggered custom protocol URLs passed via the
   * `?deep-link=` query parameter registered in `manifest.webmanifest` (supporting both
   * standard search queries and hash-based routes).
   *
   * @returns Observable stream of raw callback URIs.
   */
  protected override incomingLinks$(): Observable<string> {
    const extractFromLocation = (): string | null => {
      const searchParams = new URLSearchParams(window.location.search);
      const fromSearch = searchParams.get(WEB_PROTOCOL_PARAM);
      if (fromSearch) {
        searchParams.delete(WEB_PROTOCOL_PARAM);
        const cleanSearch = searchParams.toString();
        const cleanUrl = `${window.location.pathname}${cleanSearch ? `?${cleanSearch}` : ''}${window.location.hash}`;
        window.history.replaceState(null, '', cleanUrl);
        return fromSearch;
      }

      const hash = window.location.hash;
      const queryIndex = hash.indexOf('?');
      if (queryIndex === -1) return null;

      const hashPath = hash.slice(0, queryIndex);
      const hashParams = new URLSearchParams(hash.slice(queryIndex + 1));
      const fromHash = hashParams.get(WEB_PROTOCOL_PARAM);
      if (!fromHash) return null;

      hashParams.delete(WEB_PROTOCOL_PARAM);
      const cleanHashQuery = hashParams.toString();
      const cleanHash = `${hashPath}${cleanHashQuery ? `?${cleanHashQuery}` : ''}`;
      window.history.replaceState(
        null,
        '',
        `${window.location.pathname}${window.location.search}${cleanHash}`,
      );

      return fromHash;
    };

    return new Observable<string | null>((subscriber) => {
      subscriber.next(extractFromLocation());

      const sub = fromEvent(window, 'popstate')
        .pipe(map(() => extractFromLocation()))
        .subscribe(subscriber);

      return () => sub.unsubscribe();
    }).pipe(filter((link): link is string => link !== null));
  }
}
