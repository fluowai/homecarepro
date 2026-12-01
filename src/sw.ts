/// <reference lib="webworker" />
/* eslint-disable no-restricted-globals */

import { clientsClaim } from 'workbox-core';
import { registerRoute, setCatchHandler } from 'workbox-routing';
import { StaleWhileRevalidate, CacheFirst } from 'workbox-strategies';
import { ExpirationPlugin } from 'workbox-expiration';
import { precacheAndRoute, matchPrecache } from 'workbox-precaching';

declare const self: ServiceWorkerGlobalScope;

clientsClaim();

const manifest = (self as unknown as { __WB_MANIFEST?: unknown }).__WB_MANIFEST ?? [];
precacheAndRoute(manifest as string[]);

// SECURITY: do not cache authenticated/sensitive API responses in Service Worker.
// API calls should go to network; offline behavior must be handled by explicit,
// scoped local queues for non-sensitive operational data only.
registerRoute(
  ({ url }) => url.pathname.startsWith('/api/'),
  {
    handle: async ({ event }) => {
      try {
        return await fetch((event as FetchEvent).request);
      } catch {
        return new Response(JSON.stringify({ error: 'offline' }), {
          status: 503,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    },
  } as any
);

registerRoute(
  ({ request }) => request.destination === 'image',
  new CacheFirst({
    cacheName: 'image-cache',
    plugins: [new ExpirationPlugin({ maxEntries: 200, maxAgeSeconds: 604800 })],
  })
);

registerRoute(
  ({ request }) => request.destination === 'script' || request.destination === 'style' || request.destination === 'font',
  new StaleWhileRevalidate({
    cacheName: 'asset-cache',
    plugins: [new ExpirationPlugin({ maxEntries: 100, maxAgeSeconds: 2592000 })],
  })
);

setCatchHandler(async (ctx) => {
  const event = ctx.event as unknown as FetchEvent;
  if (event.request.mode === 'navigate') {
    return matchPrecache('/index.html');
  }
  return new Response('Not Found', { status: 404 });
});

self.addEventListener('push', (event: PushEvent) => {
  if (!event.data) return;
  const payload = event.data.json();
  const { title, body, type, severity, patientId, url } = payload;
  const options: NotificationOptions = {
    body,
    icon: severity === 'critical' ? '/pwa-192x192.png' : '/pwa-512x512.png',
    badge: '/pwa-192x192.png',
    tag: patientId ? `${type}-${patientId}` : type,
    data: { url, patientId, type },
    requireInteraction: severity === 'critical',
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener('notificationclick', (event: NotificationEvent) => {
  event.notification.close();
  if (event.action === 'dismiss') return;
  const targetUrl = event.notification.data?.url || '/alerts';
  event.waitUntil((async () => {
    const allClients = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of allClients) {
      if ('focus' in client) {
        await client.focus();
        (client as WindowClient).navigate(targetUrl);
        return;
      }
    }
    if (self.clients.openWindow) await self.clients.openWindow(targetUrl);
  })());
});

self.addEventListener('message', (event: ExtendableMessageEvent) => {
  if (event.data?.type === 'SKIP_WAITING') self.skipWaiting();
});
