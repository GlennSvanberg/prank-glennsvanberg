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
      className="key-inline"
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
      className="key-inline"
      onClick={() => {
        void openPipWindow()
      }}
    >
      Öppna flytande fönster
    </button>
  )
}
