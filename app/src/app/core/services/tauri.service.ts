/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { Injectable, NgZone, inject } from '@angular/core';
import { Params } from '@angular/router';
import { environment as env } from '@env/environment';
import { invoke, isTauri } from '@tauri-apps/api/core';
import { UnlistenFn, listen } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-shell';
import { EMPTY, Observable, filter, map, merge } from 'rxjs';

/******************************************************************************
 * Constants
 ******************************************************************************/

const SIDECAR_POLL_ATTEMPTS = 50;
const SIDECAR_POLL_INTERVAL_MS = 100;

/******************************************************************************
 * Service
 ******************************************************************************/

/**
 * Centralizes all native Tauri desktop runtime interactions (sidecar port discovery,
 * external browser launch, and IPC event subscriptions), acting as a safe no-op
 * when running in standard web or PWA environments.
 */
@Injectable({
  providedIn: 'root',
})
export class TauriService {
  private readonly ngZone = inject(NgZone);
  private cachedBaseUrl: string | null = null;

  /**
   * Whether the application is currently running inside a Tauri desktop WebView.
   */
  readonly isTauri = isTauri();

  /**
   * Resolves and caches the local Spring Boot sidecar origin (`http://localhost:<port>`),
   * polling briefly until Tomcat binds its ephemeral port.
   *
   * @returns Base URL of the local backend sidecar, or an empty string outside Tauri.
   */
  async resolveApiBaseUrl(): Promise<string> {
    if (!this.isTauri) return '';
    if (this.cachedBaseUrl !== null) return this.cachedBaseUrl;

    for (let attempt = 0; attempt < SIDECAR_POLL_ATTEMPTS; attempt++) {
      const port = await invoke<number | null>('get_api_port');
      if (port !== null) {
        this.cachedBaseUrl = `http://localhost:${port}`;
        return this.cachedBaseUrl;
      }
      await new Promise((resolve) => setTimeout(resolve, SIDECAR_POLL_INTERVAL_MS));
    }

    throw new Error('Timed out waiting for UBUMonitorWeb backend sidecar port.');
  }

  /**
   * Opens a URL in the host operating system's default browser when running in Tauri,
   * falling back to standard browser navigation in web/PWA builds.
   *
   * @param url Target external URL.
   */
  async openExternalUrl(url: string): Promise<void> {
    if (this.isTauri) {
      await open(url);
      return;
    }

    window.location.href = url;
  }

  /**
   * Emits incoming SSO callback links from either route query parameters (`?<callbackParam>=...`)
   * or native Tauri deep-link events.
   *
   * @param queryParams$ Route query parameters stream to observe.
   * @returns Observable stream of callback URL strings.
   */
  ssoCallbackLinks$(queryParams$: Observable<Params> = EMPTY): Observable<string> {
    const queryLinks$ = queryParams$.pipe(
      map((params) => params[env.callbackParam]),
      filter((link): link is string => typeof link === 'string' && link.length > 0),
    );

    return merge(queryLinks$, this.onEvent$<string>(env.callbackEvent));
  }

  /**
   * Subscribes to a native Tauri IPC event as a cold RxJS {@link Observable},
   * automatically executing emissions inside Angular's {@link NgZone} and unlistening
   * upon unsubscription. Returns {@link EMPTY} outside Tauri.
   *
   * @template T Expected event payload type.
   * @param eventName Name of the Tauri event emitted from Rust.
   * @returns Observable stream of event payloads.
   */
  onEvent$<T>(eventName: string): Observable<T> {
    if (!this.isTauri) {
      return EMPTY;
    }

    return new Observable<T>((subscriber) => {
      let unlisten: UnlistenFn | undefined;
      let disposed = false;

      listen<T>(eventName, ({ payload }) => {
        this.ngZone.run(() => subscriber.next(payload));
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