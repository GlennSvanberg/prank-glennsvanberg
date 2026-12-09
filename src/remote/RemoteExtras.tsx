import { useEffect, useState } from 'react'

import { openPipWindow, pipSupported } from './pip'

export function RemoteExtras() {
  const [pip, setPip] = useState(false)
  const [notes, setNotes] = useState('Notiser är av')

  useEffect(() => {
    setPip(pipSupported())
    if (typeof Notification !== 'undefined') {
      setNotes(Notification.permission === 'granted' ? 'Notiser är på' : 'Notiser är av')
    }
  }, [])

  return (
    <div className="grid gap-3 text-sm">
      <button
        type="button"
        className="rounded-full bg-paper px-4 py-2 text-left font-medium text-ink"
        onClick={() => {
          if (typeof Notification === 'undefined') return
          void Notification.requestPermission().then((permission) => {
            setNotes(permission === 'granted' ? 'Notiser är på' : 'Notiser är av')
          })
        }}
      >
        Tillåt notiser · {notes}
      </button>
      {pip ? (
        <button
          type="button"
          data-testid="open-pip"
          className="rounded-full bg-paper px-4 py-2 text-left font-medium text-ink"
          onClick={() => {
            void openPipWindow()
          }}
        >
          Öppna flytande fönster
        </button>
      ) : (
        <p className="text-muted">
          Den här webbläsaren saknar flytande fönster. Chrome och Edge kan lägga ett fönster
          ovanpå andra program.
        </p>
      )}
    </div>
  )
}
