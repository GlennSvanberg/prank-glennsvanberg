import { useState } from 'react'
import { toDataURL } from 'qrcode'

import { SetupFrame } from '../session'
import { encodeSub, keyToBytes } from './codec'
import type { PushSub } from './codec'

export function PushPrank() {
  const [link, setLink] = useState('')
  const [qr, setQr] = useState('')
  const [error, setError] = useState('')

  return (
    <SetupFrame
      title="Pushnotis"
      canStart={!link}
      onReset={() => {
        setLink('')
        setQr('')
        setError('')
      }}
      aside={
        qr ? (
          <img
            src={qr}
            alt="QR-kod till fjärrkontrollen"
            className="w-56 rounded-xl"
          />
        ) : null
      }
      onStart={() => {
        void subscribe().then(
          async (sub) => {
            const encoded = await encodeSub(sub)
            const next = `${window.location.origin}/pushnotis/remote#${encoded}`
            setLink(next)
            setQr(await toDataURL(next, { margin: 1, width: 280 }))
          },
          (reason: unknown) => {
            setError(
              reason instanceof Error
                ? reason.message
                : 'Det gick inte att prenumerera.',
            )
          },
        )
      }}
    >
      {error ? <p className="text-sm text-coral">{error}</p> : null}
    </SetupFrame>
  )
}

async function subscribe(): Promise<PushSub> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
    throw new Error('Den här webbläsaren kan inte ta emot push.')
  }
  const permission = await Notification.requestPermission()
  if (permission !== 'granted') throw new Error('Notiser nekades.')
  const response = await fetch('/api/vapid')
  if (!response.ok) throw new Error('Publika nyckeln saknas på servern.')
  const payload = (await response.json()) as { publicKey?: string }
  if (!payload.publicKey) throw new Error('Publika nyckeln saknas på servern.')
  const registration = await navigator.serviceWorker.register('/sw.js')
  await navigator.serviceWorker.ready
  const subscription = await registration.pushManager.subscribe({
    userVisibleOnly: true,
    applicationServerKey: keyToBytes(payload.publicKey),
  })
  const json = subscription.toJSON()
  if (!json.endpoint || !json.keys?.p256dh || !json.keys.auth) {
    throw new Error('Prenumerationen saknar nycklar.')
  }
  return {
    endpoint: json.endpoint,
    keys: { p256dh: json.keys.p256dh, auth: json.keys.auth },
  }
}
