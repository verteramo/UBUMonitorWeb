/*
 * This file is part of UBUMonitorWeb.
 *
 * @author Marcelo Verteramo Pérsico
 */

let apiConfig = null;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('message', (event) => {
  if (event.data?.type === 'SET_API_PORT' && event.data.port && event.data.basePath) {
    apiConfig = {
      baseUrl: `http://127.0.0.1:${event.data.port}`,
      prefix: `${event.data.basePath}/`,
    };

    // Confirm receipt back to the main thread so startup can proceed deterministically
    event.ports?.[0]?.postMessage({ ok: true });
  }
});

self.addEventListener('fetch', (event) => {
  if (!apiConfig) {
    return;
  }

  const url = new URL(event.request.url);

  if (url.origin === self.location.origin && url.pathname.startsWith(apiConfig.prefix)) {
    const targetUrl = `${apiConfig.baseUrl}${url.pathname}${url.search}`;

    // For GET/HEAD requests (images, downloads, queries), pass the target URL directly
    // so browser caching, Range headers, and image decoding behave identically to native requests.
    if (event.request.method === 'GET' || event.request.method === 'HEAD') {
      event.respondWith(
        fetch(targetUrl, {
          method: event.request.method,
          headers: event.request.headers,
          mode: 'cors',
          credentials: 'include',
        }),
      );
      return;
    }

    // For mutating requests (POST, PUT, PATCH, DELETE) if not already rewritten by HttpInterceptor
    const proxiedRequest = new Request(targetUrl, {
      method: event.request.method,
      headers: event.request.headers,
      body: event.request.body,
      mode: 'cors',
      credentials: 'include',
      duplex: 'half',
    });

    event.respondWith(fetch(proxiedRequest));
  }
});
