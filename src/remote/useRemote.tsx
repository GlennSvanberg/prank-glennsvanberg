import { useEffect, useRef, useState } from 'react'
import { toDataURL } from 'qrcode'

import { publishCommand } from './bus'
import { getPresence, subscribePresence } from './presence'
import type { RemoteTransport } from './transport'
import { startHost } from './transport'
import type { CommandMessage, LinkStatus, RemoteAction } from './types'

const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function makeCode() {
  const bytes = new Uint8Array(4)
  crypto.getRandomValues(bytes)
  let code = ''
  for (const byte of bytes) code += ALPHABET[byte % ALPHABET.length]
  return code
}

function isCommand(value: unknown): value is CommandMessage {
  if (typeof value !== 'object' || value === null) return false
  const record = value as { type?: unknown; id?: unknown }
  return record.type === 'command' && typeof record.id === 'string'
}

export function useRemoteHost(options: {
  prank: string
  name: string
  actions: RemoteAction[]
  onExit: () => void
  /** Remote-controlled pranks start with the phone link on. Regular pranks stay off. */
  defaultEnabled?: boolean
}) {
  const [enabled, setEnabled] = useState(options.defaultEnabled ?? false)
  const [code, setCode] = useState('')
  const [status, setStatus] = useState<LinkStatus>('disconnected')
  const [qr, setQr] = useState('')
  const [presence, setLocalPresence] = useState(getPresence)
  const [transport, setTransport] = useState<RemoteTransport | null>(null)
  const exitRef = useRef(options.onExit)
  exitRef.current = options.onExit

  const url =
    code && typeof window !== 'undefined'
      ? `${window.location.origin}/remote/${code}`
      : ''

  useEffect(() => {
    setCode(makeCode())
  }, [])

  useEffect(() => subscribePresence(() => setLocalPresence(getPresence())), [])

  useEffect(() => {
    if (!url || !enabled) return
    let gone = false
    void toDataURL(url, {
      margin: 1,
      width: 220,
      color: { dark: '#14120e', light: '#fffdf8' },
    }).then((data) => {
      if (!gone) setQr(data)
    })
    return () => {
      gone = true
    }
  }, [url, enabled])

  useEffect(() => {
    if (!enabled || !code) {
      setTransport(null)
      setStatus('disconnected')
      return
    }
    const link = startHost(code, {
      onStatus: setStatus,
      onUnavailableId: () => setCode(makeCode()),
      onData: (data) => {
        if (!isCommand(data)) return
        if (data.id === 'exit') {
          exitRef.current()
          return
        }
        publishCommand(data)
      },
    })
    setTransport(link)
    return () => link.close()
  }, [code, enabled])

  useEffect(() => {
    const hello = {
      type: 'hello' as const,
      prank: options.prank,
      name: options.name,
      mode: presence.mode,
      pip: presence.pip,
      actions: options.actions,
    }
    transport?.send(hello)
    transport?.send({
      type: 'presence',
      mode: presence.mode,
      pip: presence.pip,
    })
  }, [
    transport,
    presence,
    options.prank,
    options.name,
    options.actions,
    status,
  ])

  return { enabled, setEnabled, code, url, qr, status }
}
