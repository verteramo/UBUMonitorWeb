/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn } from '@angular/common/http';
import {
  EnvironmentProviders,
  NgZone,
  Provider,
  inject,
  provideAppInitializer,
} from '@angular/core';
import { AppError } from '@core/interceptors/app-error';
import { SessionStore } from '@core/stores/session.store';
import { environment as env } from '@env/environment';
import { invoke } from '@tauri-apps/api/core';
import { UnlistenFn, listen } from '@tauri-apps/api/event';
import { message, open as openDialog, save as saveDialog } from '@tauri-apps/plugin-dialog';
import { readTextFile, writeFile, writeTextFile } from '@tauri-apps/plugin-fs';
import { exit } from '@tauri-apps/plugin-process';
import { open } from '@tauri-apps/plugin-shell';
import { EMPTY, Observable, catchError, filter, from, merge, switchMap, throwError } from 'rxjs';
import {
  PlatformOpenFileOptions,
  PlatformSaveFileOptions,
  PlatformService,
  resolveFileExtension,
} from './platform.service';

/**
 * Tauri IPC event channel name delivering incoming OS deep-link callback URLs.
 */
const DEEP_LINK_EVENT = 'deep-link-event';

/**
 * Maximum number of polling attempts while waiting for the backend sidecar to report its bound port.
 */
const SIDECAR_POLL_ATTEMPTS = 100;

/**
 * Delay in milliseconds between consecutive sidecar port polling attempts.
 */
const SIDECAR_POLL_INTERVAL_MS = 100;

/**
 * Localized fatal error message displayed when the embedded backend sidecar stops responding.
 */
const ERR_SIDECAR_UNREACHABLE = $localize`:@@core.theInternalBackendService:The internal backend service stopped responding. Please restart the application.`;

/**
 * Tauri desktop runtime implementation.
 *
 * Encapsulates native IPC commands, backend sidecar port discovery, HTTP origin rewriting,
 * sidecar crash handling, external browser delegation, native file dialogs/filesystem plugins,
 * and OS deep-link event handling.
 */
export class TauriPlatformService extends PlatformService {
  /**
   * Cached promise resolving to the dynamic localhost port bound by the Spring Boot sidecar.
   */
  private portPromise: Promise<number> | null = null;

  /**
   * Angular zone reference captured during initialization to marshal native Tauri events back into Angular.
   */
  private ngZone: NgZone | null = null;

  /**
   * Guard flag preventing duplicate modal dialogs when multiple concurrent requests fail.
   */
  private isHandlingUnreachableSidecar = false;

  /**
   * Custom URL scheme registered with the operating system for desktop deep-link callbacks.
   */
  readonly scheme = env.project.scheme;

  /**
   * Prepends HTTP interceptors that rewrite relative backend API requests to the local
   * sidecar origin (`http://127.0.0.1:<port>`) and terminate the desktop shell with a native
   * error dialog if the embedded sidecar becomes unreachable.
   */
  override get interceptors(): HttpInterceptorFn[] {
    const rewriteSidecarOrigin: HttpInterceptorFn = (req, next) => {
      if (!req.url.startsWith(env.project.serviceBaseUrl)) {
        return next(req);
      }

      return from(this.resolveApiBaseUrl()).pipe(
        switchMap((baseUrl) =>
          next(
            req.clone({
              url: `${baseUrl}${req.url}`,
              withCredentials: true,
            }),
          ),
        ),
      );
    };

    const handleSidecarUnreachable: HttpInterceptorFn = (req, next) =>
      next(req).pipe(
        catchError((error: unknown) => {
          if (error instanceof AppError && error.isServerUnreachable) {
            if (!this.isHandlingUnreachableSidecar) {
              this.isHandlingUnreachableSidecar = true;
              return from(this.notifyFatalSidecarError()).pipe(switchMap(() => EMPTY));
            }
            return EMPTY;
          }

          return throwError(() => error);
        }),
      );

    return [handleSidecarUnreachable, rewriteSidecarOrigin];
  }

  /**
   * Registers an application initializer capturing {@link NgZone} for marshaling native events.
   */
  override get providers(): Array<Provider | EnvironmentProviders> {
    return [
      provideAppInitializer(() => {
        this.ngZone = inject(NgZone);
      }),
    ];
  }

  /**
   * Opens a native OS save dialog with selectable format filters and writes the resulting
   * payload to disk via `@tauri-apps/plugin-fs`.
   *
   * @param options Save dialog options and lazy content factory.
   */
  async saveFile(options: PlatformSaveFileOptions): Promise<void> {
    const defaultFilter = options.filters[0];
    const targetPath = await saveDialog({
      defaultPath: `${options.suggestedName}.${defaultFilter.extension}`,
      filters: options.filters.map((f) => ({
        name: f.label,
        extensions: [f.extension],
      })),
    });

    if (!targetPath) return;

    const selectedExt = resolveFileExtension(targetPath, defaultFilter.extension);
    const payload = await options.createContent(selectedExt);

    if (payload instanceof Blob) {
      await writeFile(targetPath, new Uint8Array(await payload.arrayBuffer()));
    } else {
      await writeTextFile(targetPath, payload);
    }
  }

  /**
   * Opens a native OS file picker and reads the selected file's UTF-8 text contents via
   * `@tauri-apps/plugin-fs`.
   *
   * @param options Optional format filters.
   * @returns File UTF-8 text contents, or `null` if cancelled.
   */
  async openTextFile(options?: PlatformOpenFileOptions): Promise<string | null> {
    const selected = await openDialog({
      multiple: false,
      ...(options?.filters?.length
        ? {
            filters: options.filters.map((f) => ({
              name: f.label,
              extensions: [f.extension],
            })),
          }
        : {}),
    });

    if (typeof selected !== 'string' || !selected) {
      return null;
    }

    return readTextFile(selected);
  }

  /**
   * Opens a pre-validated HTTP(S) {@link url} in the operating system's default external
   * browser via Tauri's shell plugin.
   *
   * @param url Normalized external HTTP(S) URL to open.
   */
  protected override async openValidatedExternalUrl(url: string): Promise<void> {
    await open(url);
  }

  /**
   * Merges the single-use cold-start deep link (atomically consumed from the Rust backend)
   * with live native Tauri deep-link events emitted on {@link DEEP_LINK_EVENT}.
   *
   * @returns Combined observable stream of raw callback URIs.
   */
  protected override incomingLinks$(): Observable<string> {
    const sessionStore = inject(SessionStore);

    const initialDeepLink$ = sessionStore.isAuthenticated()
      ? EMPTY
      : from(invoke<string | null>('take_initial_deep_link')).pipe(
          filter((url): url is string => typeof url === 'string' && url.length > 0),
        );

    return merge(initialDeepLink$, this.onEvent$<string>(DEEP_LINK_EVENT));
  }

  /**
   * Displays a native OS modal error dialog and exits the desktop process once dismissed.
   *
   * @param code Deterministic error code shown in the dialog caption (`Error {code}`).
   */
  private async notifyFatalSidecarError(code = 1): Promise<void> {
    await message(ERR_SIDECAR_UNREACHABLE, {
      title: `Error ${code}`,
      kind: 'error',
    });
    await exit(code);
  }

  /**
   * Returns a memoized promise for the backend sidecar TCP port, resetting the cache on failure
   * so subsequent requests can retry discovery.
   *
   * @returns Promise resolving to the active sidecar port number.
   */
  private resolveApiPort(): Promise<number> {
    if (!this.portPromise) {
      this.portPromise = this.pollApiPort().catch((err) => {
        this.portPromise = null;
        throw err;
      });
    }
    return this.portPromise;
  }

  /**
   * Resolves the loopback base URL (`http://127.0.0.1:<port>`) for the local backend sidecar.
   *
   * @returns Promise resolving to the sidecar origin URL.
   */
  private async resolveApiBaseUrl(): Promise<string> {
    const port = await this.resolveApiPort();
    return `http://127.0.0.1:${port}`;
  }

  /**
   * Polls the Tauri `get_api_port` IPC command until the spawned Java sidecar reports its
   * listening port or {@link SIDECAR_POLL_ATTEMPTS} is exceeded.
   *
   * @returns Promise resolving to the bound sidecar port.
   * @throws Error if the sidecar does not report a port within the polling window.
   */
  private async pollApiPort(): Promise<number> {
    for (let attempt = 0; attempt < SIDECAR_POLL_ATTEMPTS; attempt++) {
      const port = await invoke<number | null>('get_api_port');
      if (port !== null) {
        return port;
      }
      await new Promise((resolve) => setTimeout(resolve, SIDECAR_POLL_INTERVAL_MS));
    }

    throw new Error('Timed out waiting for UBUMonitorWeb backend sidecar port.');
  }

  /**
   * Wraps a Tauri event listener in a cold RxJS {@link Observable} that runs emissions inside
   * Angular's {@link NgZone} and automatically unregisters on unsubscription.
   *
   * @template T Expected event payload type.
   * @param eventName Name of the Tauri event channel to subscribe to.
   * @returns Observable stream of event payloads.
   */
  private onEvent$<T>(eventName: string): Observable<T> {
    return new Observable<T>((subscriber) => {
      let unlisten: UnlistenFn | undefined;
      let disposed = false;

      listen<T>(eventName, ({ payload }) => {
        if (this.ngZone) {
          this.ngZone.run(() => subscriber.next(payload));
        } else {
          subscriber.next(payload);
        }
      })
        .then((fn) => {
          if (disposed) {
            fn();
          } else {
            unlisten = fn;
          }
        })
        .catch((err) => subscriber.error(err));

      return () => {
        disposed = true;
        unlisten?.();
      };
    });
  }
}
