import { useEffect, useState } from 'react'

import { openPipWindow } from './pip'

export function NotifyButton() {
  const [granted, setGranted] = useState(false)

  useEffect(() => {
    if (
      typeof Notification !== 'undefined' &&
      Notification.permission === 'granted'
    ) {
      setGranted(true)
    }
  }, [])

  return (
    <button
      type="button"
      disabled={granted}
      className="w-fit rounded-full bg-paper px-4 py-2 text-sm font-medium text-ink disabled:opacity-60"
      onClick={() => {
        if (typeof Notification === 'undefined') return
        void Notification.requestPermission().then((permission) => {
          setGranted(permission === 'granted')
        })
      }}
    >
      {granted ? 'Notiser på' : 'Tillåt notiser'}
    </button>
  )
}

export function PipButton() {
  return (
    <button
      type="button"
      data-testid="open-pip"
      className="w-fit rounded-full bg-paper px-4 py-2 text-sm font-medium text-ink"
      onClick={() => {
        void openPipWindow()
      }}
    >
      Öppna flytande fönster
    </button>
  )
}
