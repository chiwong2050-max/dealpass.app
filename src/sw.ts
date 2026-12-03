/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching';
import { clientsClaim } from 'workbox-core';
import { registerRoute } from 'workbox-routing';
import { CacheFirst, StaleWhileRevalidate, NetworkFirst, NetworkOnly } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { CacheableResponsePlugin } from 'workbox-cacheable-response';
import { createHandlerBoundToURL } from 'workbox-precaching';

declare let self: ServiceWorkerGlobalScope;

self.skipWaiting();
clientsClaim();

// 1. Precache App Shell (HTML, JS, CSS)
const manifest = (self as any).__WB_MANIFEST;
if (manifest && Array.isArray(manifest)) {
    cleanupOutdatedCaches();
    precacheAndRoute(manifest);
}

// 2. Navigation: network-first HTML (SPA support)
// A new deploy must not stay stuck behind a cached shell, so we always try the
// network first. When the visitor is offline we fall back to the precached app
// shell so refreshing a route like /offers/123 still renders the app.
const htmlStrategy = new NetworkFirst({
    cacheName: 'html-cache',
    networkTimeoutSeconds: 3,
    plugins: [
        new ExpirationPlugin({ maxEntries: 10 }),
    ],
});

try {
    const shell = createHandlerBoundToURL('/index.html');
    registerRoute(
        ({ request }) => request.mode === 'navigate',
        async (params) => {
            try {
                return await htmlStrategy.handle(params);
            } catch (error) {
                return shell(params);
            }
        },
    );
} catch (error) {
    console.log('Workbox: precached app shell unavailable (likely dev mode). Using NetworkFirst only.');
    registerRoute(({ request }) => request.mode === 'navigate', htmlStrategy);
}

// 2b. Network-first for the app's own JS/CSS so a new deploy is picked up.
// Anything already handled by the revisioned precache stays fast; this covers
// same-origin scripts and styles that are not precached.
registerRoute(
    ({ url, request }) =>
        url.origin === self.location.origin &&
        (request.destination === 'script' || request.destination === 'style'),
    new NetworkFirst({
        cacheName: 'assets-network-cache',
        networkTimeoutSeconds: 3,
        plugins: [
            new ExpirationPlugin({ maxEntries: 60, maxAgeSeconds: 7 * 24 * 60 * 60 }),
        ],
    }),
);

// 3. Cache Images (User avatars, Deal photos) - CacheFirst
// Serve from cache immediately, only go to network if missing.
registerRoute(
  ({ request }) => request.destination === 'image',
  new CacheFirst({
    cacheName: 'images-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 100,
        maxAgeSeconds: 30 * 24 * 60 * 60, // 30 Days
      }),
    ],
  })
);

// 4. Cache API Responses (Deals, Business Info) - StaleWhileRevalidate
// Serve cached content immediately for speed/offline, then update in background.
// Only cache GET requests.
registerRoute(
  ({ url, request }) => (url.pathname.startsWith('/api/offers') || url.pathname.startsWith('/api/businesses')) && request.method === 'GET',
  new StaleWhileRevalidate({
    cacheName: 'api-cache',
    plugins: [
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
      new ExpirationPlugin({
        maxEntries: 500,
        maxAgeSeconds: 24 * 60 * 60, // 24 Hours
      }),
    ],
  })
);

// 5. Handle Push Notifications
self.addEventListener('push', (event) => {
  const data = event.data?.json() ?? { title: 'New Deal!', body: 'Check out the latest offer.' };
  
  const options = {
    body: data.body,
    icon: '/pwa-192x192.png',
    badge: '/mask-icon.svg',
    data: data.url || '/', // URL to open on click
    vibrate: [100, 50, 100],
    actions: [
        { action: 'view', title: 'View Deal' }
    ]
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options)
  );
});

// 6. Handle Notification Click
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  // URL to open (from payload)
  const urlToOpen = new URL(event.notification.data, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      // Check if there is already a window open with this URL
      for (const client of windowClients) {
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      // If not, open a new window
      if (self.clients.openWindow) {
        return self.clients.openWindow(urlToOpen);
      }
    })
  );
});