// No intercepta peticiones ni almacena recursos de la aplicación.
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim())
})

self.addEventListener('notificationclick', (event) => {
  if (event.notification.tag !== 'healthy-life-water-reminder') return
  event.notification.close()
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
      const app = clients.find((client) =>
        client.url.startsWith(self.registration.scope),
      )
      return app ? app.focus() : self.clients.openWindow(self.registration.scope)
    }),
  )
})
