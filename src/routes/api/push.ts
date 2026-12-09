import { createFileRoute } from '@tanstack/react-router'
import { sendNotification, setVapidDetails } from 'web-push'

import { iconFor } from '../../pranks/push/apps'

const lastSent = new Map<string, number>()

const ALLOWED = new Set([
  'fcm.googleapis.com',
  'updates.push.services.mozilla.com',
  'web.push.apple.com',
])

function allowedEndpoint(endpoint: string) {
  let url: URL
  try {
    url = new URL(endpoint)
  } catch {
    return false
  }
  if (url.protocol !== 'https:') return false
  if (ALLOWED.has(url.hostname)) return true
  return url.hostname.endsWith('.notify.windows.com')
}

export const Route = createFileRoute('/api/push')({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json()) as {
          subscription?: { endpoint?: string; keys?: { p256dh?: string; auth?: string } }
          title?: string
          text?: string
          app?: string
          requireInteraction?: boolean
          reveal?: string
        }
        const endpoint = body.subscription?.endpoint ?? ''
        const p256dh = body.subscription?.keys?.p256dh ?? ''
        const auth = body.subscription?.keys?.auth ?? ''
        if (!allowedEndpoint(endpoint) || !p256dh || !auth) {
          return Response.json({ error: 'Ogiltig prenumeration' }, { status: 400 })
        }

        const publicKey = process.env.VAPID_PUBLIC_KEY
        const privateKey = process.env.VAPID_PRIVATE_KEY
        const subject = process.env.VAPID_SUBJECT
        if (!publicKey || !privateKey || !subject) {
          return Response.json({ error: 'VAPID saknas' }, { status: 503 })
        }

        const now = Date.now()
        const previous = lastSent.get(endpoint) ?? 0
        if (now - previous < 5000) {
          return Response.json({ error: 'Vänta fem sekunder' }, { status: 429 })
        }
        lastSent.set(endpoint, now)

        const title = (body.title ?? 'Meddelande').slice(0, 80)
        const text = (body.text ?? '').slice(0, 180)
        const reveal = body.reveal === 'pranked' || body.reveal === 'rickroll' ? body.reveal : ''
        const url = reveal ? new URL(`/pushnotis/visas?till=${reveal}`, request.url).toString() : ''
        const icon = new URL(iconFor(body.app ?? 'custom'), request.url).toString()

        setVapidDetails(subject, publicKey, privateKey)
        try {
          await sendNotification(
            { endpoint, keys: { p256dh, auth } },
            JSON.stringify({
              title,
              body: text,
              icon,
              requireInteraction: Boolean(body.requireInteraction),
              url,
            }),
          )
        } catch (error) {
          const statusCode =
            typeof error === 'object' && error && 'statusCode' in error ? Number(error.statusCode) : 502
          return Response.json({ error: 'Push-tjänsten nekade' }, { status: statusCode >= 400 ? statusCode : 502 })
        }
        return Response.json({ ok: true }, { status: 201 })
      },
    },
  },
})
