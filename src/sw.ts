/// <reference lib="webworker" />
import { precacheAndRoute, cleanupOutdatedCaches } from 'workbox-precaching';
import { clientsClaim } from 'workbox-core';

declare const self: ServiceWorkerGlobalScope & { __WB_MANIFEST: any };

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);

self.addEventListener('push', (event) => {
  let data: any = {};
  try { data = event.data ? event.data.json() : {}; } catch { data = { title: 'RUAGENTS', body: event.data?.text() }; }
  const title = data.title || 'RUAGENTS';
  const opts: NotificationOptions & { actions?: any[] } = {
    body: data.body || '',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
    tag: data.tag,
    data: { url: data.url || '/' },
    requireInteraction: Boolean(data.sticky)
  };
  event.waitUntil(self.registration.showNotification(title, opts));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || '/';
  event.waitUntil(
    (async () => {
      const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
      for (const c of all) {
        if ('focus' in c) {
          await (c as WindowClient).focus();
          try { await (c as WindowClient).navigate(url); } catch { /* ignore */ }
          return;
        }
      }
      await self.clients.openWindow(url);
    })()
  );
});
