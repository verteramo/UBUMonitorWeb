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
import { Params } from '@angular/router';
import { environment as env } from '@env/environment';
import { invoke } from '@tauri-apps/api/core';
import { UnlistenFn, listen } from '@tauri-apps/api/event';
import { open } from '@tauri-apps/plugin-shell';
import { EMPTY, Observable, from, merge, switchMap } from 'rxjs';
import { PlatformService } from './platform.service';

const PROXY_PATH = '/tauri.proxy.js';
const SIDECAR_POLL_ATTEMPTS = 100;
const SIDECAR_POLL_INTERVAL_MS = 100;

/**
 * Tauri desktop runtime implementation.
 * Encapsulates all native IPC, sidecar port discovery, HTTP origin rewriting,
 * proxy Service Worker registration, and deep-link event handling.
 */
export class TauriPlatformService extends PlatformService {
  private portPromise: Promise<number> | null = null;
  private ngZone: NgZone | null = null;

  readonly callbackScheme = env.desktopScheme;

  override get interceptors(): HttpInterceptorFn[] {
    return [
      (req, next) => {
        if (!req.url.startsWith(env.serviceBaseUrl)) {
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

  override get providers(): Array<Provider | EnvironmentProviders> {
    return [
      provideAppInitializer(() => {
        this.ngZone = inject(NgZone);
        return this.initializeProxy();
      }),
    ];
  }

  async openExternalUrl(url: string): Promise<void> {
    await open(url);
  }

  override ssoCallbackLinks$(queryParams$: Observable<Params> = EMPTY): Observable<string> {
    return merge(super.ssoCallbackLinks$(queryParams$), this.onEvent$<string>(env.callbackEvent));
  }

  private resolveApiPort(): Promise<number> {
    if (!this.portPromise) {
      this.portPromise = this.pollApiPort().catch((err) => {
        this.portPromise = null;
        throw err;
      });
    }
    return this.portPromise;
  }

  private async resolveApiBaseUrl(): Promise<string> {
    const port = await this.resolveApiPort();
    return `http://127.0.0.1:${port}`;
  }

  private async initializeProxy(): Promise<void> {
    const port = await this.resolveApiPort();

    if (!('serviceWorker' in navigator)) {
      return;
    }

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
  }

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

  private sendPortToWorker(worker: ServiceWorker, port: number): Promise<void> {
    return new Promise((resolve) => {
      const channel = new MessageChannel();
      channel.port1.onmessage = () => resolve();
      worker.postMessage({ type: 'SET_API_PORT', port }, [channel.port2]);
    });
  }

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
