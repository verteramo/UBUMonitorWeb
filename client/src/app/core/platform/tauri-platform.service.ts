/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

import { HttpInterceptorFn } from '@angular/common/http';
import {
  DOCUMENT,
  DestroyRef,
  EnvironmentProviders,
  NgZone,
  Provider,
  inject,
  provideAppInitializer,
} from '@angular/core';
import { Params } from '@angular/router';
import { environment as env } from '@env/environment';
import { invoke } from '@tauri-apps/api/core';
import { UnlistenFn, listen } from '@tauri-apps/api/event';
import { getCurrent } from '@tauri-apps/plugin-deep-link';
import { open } from '@tauri-apps/plugin-shell';
import { EMPTY, Observable, filter, from, map, merge, switchMap } from 'rxjs';
import { PlatformService } from './platform.service';

/**
 * Path to the Service Worker script that proxies relative API requests to the local sidecar port.
 */
const PROXY_PATH = '/tauri.proxy.js';

/**
 * Maximum number of polling attempts while waiting for the backend sidecar to report its bound port.
 */
const SIDECAR_POLL_ATTEMPTS = 100;

/**
 * Delay in milliseconds between consecutive sidecar port polling attempts.
 */
const SIDECAR_POLL_INTERVAL_MS = 100;

/**
 * Tauri desktop runtime implementation.
 *
 * Encapsulates native IPC commands, backend sidecar port discovery, HTTP origin rewriting,
 * proxy Service Worker registration, external anchor delegation to the system browser,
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
   * Custom URL scheme registered with the operating system for desktop SSO callbacks.
   */
  readonly callbackScheme = env.project.callbackScheme;

  /**
   * Prepends an HTTP interceptor that rewrites relative backend API requests to the local
   * sidecar origin (`http://127.0.0.1:<port>`) with credentials enabled.
   */
  override get interceptors(): HttpInterceptorFn[] {
    return [
      (req, next) => {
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
      },
    ];
  }

  /**
   * Registers an application initializer that captures {@link NgZone} and configures
   * the local proxy Service Worker once the sidecar port is available.
   */
  override get providers(): Array<Provider | EnvironmentProviders> {
    return [
      provideAppInitializer(() => {
        this.ngZone = inject(NgZone);
        return this.initializeProxy();
      }),
    ];
  }

  /**
   * Registers global platform hooks and intercepts capture-phase clicks on external
   * HTTP(S) anchors so they open in the operating system's default browser rather than
   * inside the embedded WebView.
   */
  override initialize(): void {
    super.initialize();

    const document = inject(DOCUMENT);
    const destroyRef = inject(DestroyRef);

    const handleExternalClick = (event: MouseEvent): void => {
      if (event.defaultPrevented) return;

      const anchor = (event.target as Element | null)?.closest('a[href]');
      if (!(anchor instanceof HTMLAnchorElement)) return;

      const { protocol, origin } = anchor;
      const isHttp = protocol === 'http:' || protocol === 'https:';
      const isExternalOrigin = origin !== document.location.origin;

      if (isHttp && (isExternalOrigin || anchor.target === '_blank')) {
        event.preventDefault();
        void this.openExternalUrl(anchor.href);
      }
    };

    document.addEventListener('click', handleExternalClick, { capture: true });
    destroyRef.onDestroy(() =>
      document.removeEventListener('click', handleExternalClick, { capture: true }),
    );
  }

  /**
   * Opens [url] in the operating system's default external browser via Tauri's shell plugin.
   *
   * @param url Target external URL to open.
   */
  async openExternalUrl(url: string): Promise<void> {
    await open(url);
  }

  /**
   * Merges query-parameter callback links, initial cold-start deep links, and live native
   * Tauri deep-link events emitted on {@link env.project.callbackEvent}.
   *
   * @param queryParams$ Route query parameters stream to observe.
   * @returns Combined observable stream of raw callback URIs.
   */
  protected override ssoCallbackLinks$(
    queryParams$: Observable<Params> = EMPTY,
  ): Observable<string> {
    const initialDeepLink$ = from(getCurrent()).pipe(
      map((urls) => urls?.[0]),
      filter((url): url is string => typeof url === 'string' && url.length > 0),
    );

    return merge(
      super.ssoCallbackLinks$(queryParams$),
      initialDeepLink$,
      this.onEvent$<string>(env.project.callbackEvent),
    );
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
   * Registers the proxy Service Worker and transfers the resolved sidecar port over a
   * {@link MessageChannel} so non-XHR asset/media requests are routed to the backend.
   */
  private async initializeProxy(): Promise<void> {
    const port = await this.resolveApiPort();

    const isHttpProtocol =
      window.location.protocol === 'http:' || window.location.protocol === 'https:';

    if (!isHttpProtocol || !('serviceWorker' in navigator)) {
      return;
    }

    try {
      const registration = await navigator.serviceWorker.register(PROXY_PATH, {
        scope: '/',
      });

      await navigator.serviceWorker.ready;

      if (!navigator.serviceWorker.controller) {
        await new Promise<void>((resolve) => {
          navigator.serviceWorker.addEventListener('controllerchange', () => resolve(), {
            once: true,
          });
        });
      }

      const worker = navigator.serviceWorker.controller ?? registration.active;
      if (worker) {
        await this.sendPortToWorker(worker, port);
      }
    } catch (err) {
      console.warn('Proxy Service Worker unavailable on this platform:', err);
    }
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
   * Sends the active sidecar port and configured API base path to the controlling Service Worker
   * and awaits acknowledgment.
   *
   * @param worker Target active {@link ServiceWorker} instance.
   * @param port Bound TCP port of the backend sidecar.
   */
  private sendPortToWorker(worker: ServiceWorker, port: number): Promise<void> {
    return new Promise((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => resolve();
      worker.postMessage({ type: 'SET_API_PORT', port, basePath: env.project.serviceBaseUrl }, [
        channel.port2,
      ]);
    });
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
