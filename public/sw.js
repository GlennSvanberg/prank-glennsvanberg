self.addEventListener('push', (event) => {
  const fallback = {
    title: 'Meddelande',
    body: '',
    icon: '/push/custom.png',
    requireInteraction: false,
    url: '',
  }
  let payload = fallback
  try {
    payload = { ...fallback, ...event.data.json() }
  } catch {
    payload = fallback
  }
  event.waitUntil(
    self.registration.showNotification(payload.title, {
      body: payload.body,
      icon: payload.icon,
      requireInteraction: Boolean(payload.requireInteraction),
      data: { url: payload.url },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const url = event.notification.data && event.notification.data.url
  if (!url) return
  event.waitUntil(self.clients.openWindow(url))
})
