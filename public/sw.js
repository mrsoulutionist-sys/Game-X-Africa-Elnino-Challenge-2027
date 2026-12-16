/* Emberward Progressive Web App Service Worker
 * Handles core asset caching, OS-level push notifications, and notification deep-links.
 * Integration note: Web Push VAPID payloads or FCM / Supabase Edge Function pushes arrive via the 'push' event below.
 */

const CACHE_VERSION = 'emberward-pwa-v1';
const CORE_SHELL_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './pwa-192x192.png',
  './pwa-512x512.png',
  './pwa-maskable-512x512.png',
  './apple-touch-icon.png',
];

function isDevOrApiPath(pathname) {
  return (
    pathname.startsWith('/api/') ||
    pathname.startsWith('/src/') ||
    pathname.startsWith('/@vite') ||
    pathname.startsWith('/@fs') ||
    pathname.startsWith('/@react-refresh') ||
    pathname.includes('node_modules') ||
    pathname.endsWith('sw.js')
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_VERSION)
      .then((cache) =>
        Promise.allSettled(
          CORE_SHELL_URLS.map((url) =>
            cache.add(new Request(url, { cache: 'reload' })).catch(() => undefined)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('emberward-pwa-') && key !== CACHE_VERSION)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isDevOrApiPath(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const clone = response.clone();
            caches.open(CACHE_VERSION).then((cache) => cache.put('./index.html', clone));
          }
          return response;
        })
        .catch(() => caches.match('./index.html').then((cached) => cached || caches.match('./')))
    );
    return;
  }

  const isStaticAsset =
    url.pathname.includes('/assets/') ||
    /\.(?:js|css|png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(url.pathname);

  if (isStaticAsset) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkPromise = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const clone = response.clone();
              caches.open(CACHE_VERSION).then((cache) => cache.put(request, clone));
            }
            return response;
          })
          .catch(() => cached);

        return cached || networkPromise;
      })
    );
  }
});

function buildNotificationOptions(payload) {
  const safe = payload && typeof payload === 'object' ? payload : {};
  const zone = typeof safe.zone === 'string' ? safe.zone : 'biolab';
  const alertType = typeof safe.alertType === 'string' ? safe.alertType : '';
  const openBioLab = Boolean(safe.openBioLab);
  const targetUrl =
    typeof safe.url === 'string' && safe.url
      ? safe.url
      : `./?zone=${encodeURIComponent(zone)}${alertType ? `&alertType=${encodeURIComponent(alertType)}` : ''}${openBioLab ? '&openBioLab=1' : ''}`;

  return {
    title: typeof safe.title === 'string' && safe.title ? safe.title : 'Emberward · Garden Alert',
    options: {
      body:
        typeof safe.body === 'string' && safe.body
          ? safe.body
          : 'Prof. E detected an active challenge in your hydroponic garden.',
      icon: typeof safe.icon === 'string' && safe.icon ? safe.icon : './pwa-192x192.png',
      badge: typeof safe.badge === 'string' && safe.badge ? safe.badge : './pwa-192x192.png',
      tag: typeof safe.tag === 'string' && safe.tag ? safe.tag : 'emberward-alert',
      renotify: true,
      requireInteraction: Boolean(safe.requireInteraction),
      vibrate: [180, 80, 180],
      data: {
        zone,
        alertType,
        openBioLab,
        url: targetUrl,
      },
    },
  };
}

// Background Web Push / FCM / Supabase Push handler
self.addEventListener('push', (event) => {
  let payload = {};
  if (event.data) {
    try {
      payload = event.data.json();
    } catch {
      payload = { body: event.data.text() };
    }
  }
  const { title, options } = buildNotificationOptions(payload);
  event.waitUntil(self.registration.showNotification(title, options));
});

// Direct notification trigger / scheduled check bridge from main thread
self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'EMBERWARD_SHOW_NOTIFICATION') {
    const { title, options } = buildNotificationOptions(data.payload);
    event.waitUntil(self.registration.showNotification(title, options));
  }
});

// Notification tap handler — focuses open Emberward tab or launches directly into the target zone
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = event.notification.data || {};
  const targetUrl = new URL(data.url || './', self.location.origin).href;

  event.waitUntil(
    self.clients
      .matchAll({ type: 'window', includeUncontrolled: true })
      .then((windowClients) => {
        for (const client of windowClients) {
          if (client.url.startsWith(self.location.origin) && 'focus' in client) {
            client.postMessage({
              type: 'EMBERWARD_NOTIFICATION_CLICK',
              zone: data.zone || 'garden',
              alertType: data.alertType || null,
              openBioLab: Boolean(data.openBioLab),
            });
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(targetUrl);
        }
        return undefined;
      })
  );
});
