/// <reference lib="webworker" />
import { cleanupOutdatedCaches, precacheAndRoute } from 'workbox-precaching'
import { registerRoute } from 'workbox-routing'
import { CacheFirst, StaleWhileRevalidate } from 'workbox-strategies'
import { ExpirationPlugin } from 'workbox-expiration'
import { CacheableResponsePlugin } from 'workbox-cacheable-response'

declare const self: ServiceWorkerGlobalScope

cleanupOutdatedCaches()
precacheAndRoute(self.__WB_MANIFEST)

// Quran API caching
registerRoute(
  /^https:\/\/api\.quran\.com\/api\/v4\/.*/i,
  new StaleWhileRevalidate({
    cacheName: 'quran-api-cache',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 500,
        maxAgeSeconds: 60 * 60 * 24 * 30,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  }),
)

// Per-page Mushaf fonts (QCF v2 plain + v4 tajweed). Each page's font never changes, so
// keep any page already opened for offline reading.
registerRoute(
  /^https:\/\/verses\.quran\.foundation\/fonts\/quran\/hafs\/.*\.woff2$/i,
  new CacheFirst({
    cacheName: 'qcf-page-fonts',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 1208,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  }),
)

// Google Fonts stylesheets
registerRoute(
  /^https:\/\/fonts\.googleapis\.com\/.*/i,
  new CacheFirst({
    cacheName: 'google-fonts-stylesheets',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 10,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  }),
)

// Google Fonts webfonts
registerRoute(
  /^https:\/\/fonts\.gstatic\.com\/.*/i,
  new CacheFirst({
    cacheName: 'google-fonts-webfonts',
    plugins: [
      new ExpirationPlugin({
        maxEntries: 30,
        maxAgeSeconds: 60 * 60 * 24 * 365,
      }),
      new CacheableResponsePlugin({
        statuses: [0, 200],
      }),
    ],
  }),
)

// Web Push notification handler
self.addEventListener('push', (event) => {
  if (!event.data) return

  let payload: {
    title?: string
    body?: string
    tag?: string
    url?: string
  } = {}

  try {
    payload = event.data.json()
  } catch {
    payload = { title: 'Haqq — Azan', body: event.data.text() }
  }

  const title = payload.title ?? 'Haqq — Waktu Solat'
  const options: NotificationOptions = {
    body: payload.body ?? 'It is time for prayer.',
    icon: '/Haqq/favicon.svg',
    badge: '/Haqq/favicon.svg',
    tag: payload.tag ?? 'haqq-azan',
    data: { url: payload.url ?? '/Haqq/' },
  }

  event.waitUntil(self.registration.showNotification(title, options))
})

// Focus or open app when notification is clicked
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = (event.notification.data as { url?: string } | undefined)?.url ?? '/Haqq/'

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          return client.focus()
        }
      }
      return self.clients.openWindow(targetUrl)
    }),
  )
})
