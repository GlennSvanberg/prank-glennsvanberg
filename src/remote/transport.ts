import type { DataConnection } from 'peerjs'
import Peer from 'peerjs'
import type { LinkStatus } from './types'

/**
 * WebRTC data channel via PeerJS and its public broker.
 * Replace this file with a Convex or Supabase Realtime implementation
 * if a corporate network blocks WebRTC. Callers only use startHost / startGuest.
 */

export type TransportEvents = {
  onStatus: (status: LinkStatus) => void
  onData: (data: unknown) => void
  onUnavailableId?: () => void
}

export type RemoteTransport = {
  send: (data: unknown) => void
  close: () => void
}

const HEARTBEAT_MS = 3000
const STALE_MS = 8000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function attach(
  getConn: () => DataConnection | null,
  setConn: (conn: DataConnection | null) => void,
  events: TransportEvents,
  reconnect: () => void,
) {
  let lastSeen = Date.now()
  const mark = () => {
    lastSeen = Date.now()
  }

  const bind = (conn: DataConnection) => {
    const previous = getConn()
    if (previous && previous !== conn) previous.close()
    setConn(conn)
    conn.on('open', () => {
      mark()
      events.onStatus('connected')
    })
    conn.on('data', (data) => {
      mark()
      if (isRecord(data) && data.type === 'ping') {
        conn.send({ type: 'pong', t: Date.now() })
        return
      }
      if (isRecord(data) && data.type === 'pong') return
      events.onData(data)
    })
    conn.on('close', () => {
      if (getConn() === conn) setConn(null)
      events.onStatus('disconnected')
      reconnect()
    })
    conn.on('error', () => {
      events.onStatus('disconnected')
    })
  }

  const beat = window.setInterval(() => {
    const conn = getConn()
    if (conn?.open) conn.send({ type: 'ping', t: Date.now() })
    if (Date.now() - lastSeen > STALE_MS && getConn()) {
      events.onStatus('disconnected')
      getConn()?.close()
    }
  }, HEARTBEAT_MS)

  return {
    bind,
    close() {
      window.clearInterval(beat)
    },
  }
}

export function peerIdFor(code: string) {
  return `prank-${code}`
}

export function startHost(code: string, events: TransportEvents): RemoteTransport {
  const peer = new Peer(peerIdFor(code))
  let conn: DataConnection | null = null
  let closed = false
  const link = attach(
    () => conn,
    (next) => {
      conn = next
    },
    events,
    () => {
      if (!closed) events.onStatus('disconnected')
    },
  )

  peer.on('open', () => {
    events.onStatus('disconnected')
  })
  peer.on('connection', (incoming) => {
    link.bind(incoming)
  })
  peer.on('disconnected', () => {
    events.onStatus('disconnected')
    if (!closed) peer.reconnect()
  })
  peer.on('error', (error) => {
    if (error.type === 'unavailable-id') events.onUnavailableId?.()
    else events.onStatus('disconnected')
  })

  return {
    send(data) {
      if (conn?.open) conn.send(data)
    },
    close() {
      closed = true
      link.close()
      conn?.close()
      peer.destroy()
    },
  }
}

export function startGuest(code: string, events: TransportEvents): RemoteTransport {
  const peer = new Peer()
  let conn: DataConnection | null = null
  let closed = false
  let retry = 0

  const link = attach(
    () => conn,
    (next) => {
      conn = next
    },
    events,
    () => {
      schedule()
    },
  )

  const dial = () => {
    if (closed || peer.destroyed) return
    events.onStatus('connecting')
    const next = peer.connect(peerIdFor(code), { reliable: true })
    link.bind(next)
  }

  const schedule = () => {
    if (closed) return
    window.clearTimeout(retry)
    retry = window.setTimeout(dial, 2000)
  }

  peer.on('open', dial)
  peer.on('disconnected', () => {
    events.onStatus('disconnected')
    if (!closed) peer.reconnect()
  })
  peer.on('error', (error) => {
    events.onStatus('disconnected')
    if (error.type === 'peer-unavailable' || error.type === 'network') schedule()
  })

  return {
    send(data) {
      if (conn?.open) conn.send(data)
    },
    close() {
      closed = true
      window.clearTimeout(retry)
      link.close()
      conn?.close()
      peer.destroy()
    },
  }
}
