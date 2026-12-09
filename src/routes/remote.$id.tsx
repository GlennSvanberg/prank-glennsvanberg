import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import {
  backgroundActions,
  exitAction,
  foregroundActions,
  pipActions,
  screenshotRemoteActions,
} from '@/remote/catalog'
import { skinMarkup } from '@/remote/pip'
import type { RemoteTransport } from '@/remote/transport'
import { startGuest } from '@/remote/transport'
import type { HelloMessage, LinkStatus, PresenceMessage, RemoteAction } from '@/remote/types'

export const Route = createFileRoute('/remote/$id')({
  component: RemotePage,
  head: () => ({ meta: [{ title: 'Fjärrkontroll' }] }),
})

function isHello(value: unknown): value is HelloMessage {
  if (typeof value !== 'object' || value === null) return false
  const record = value as { type?: unknown; actions?: unknown }
  return record.type === 'hello' && Array.isArray(record.actions)
}

function isPresence(value: unknown): value is PresenceMessage {
  if (typeof value !== 'object' || value === null) return false
  const record = value as { type?: unknown; mode?: unknown }
  return record.type === 'presence' && (record.mode === 'background' || record.mode === 'foreground')
}

function RemotePage() {
  const { id } = Route.useParams()
  const [status, setStatus] = useState<LinkStatus>('connecting')
  const [hello, setHello] = useState<HelloMessage | null>(null)
  const [mode, setMode] = useState<'background' | 'foreground'>('foreground')
  const [pip, setPip] = useState(false)
  const [texts, setTexts] = useState<Record<string, string>>({
    say: '',
    notify: 'Har du en minut?',
    typist: '',
    call: 'Chefen',
    'fake-toast': 'Möte om 2 minuter',
  })
  const [titles, setTitles] = useState('Microsoft Teams – Chefen')
  const [skins, setSkins] = useState(false)
  const transportRef = useRef<RemoteTransport | null>(null)

  useEffect(() => {
    const preview = new URLSearchParams(window.location.search).get('preview')
    if (preview === 'background' || preview === 'foreground' || preview === 'pip') {
      setStatus('connected')
      setMode(preview === 'background' ? 'background' : 'foreground')
      setPip(preview === 'pip')
      setHello({
        type: 'hello',
        prank: 'skarmdump',
        name: 'Skärmdump',
        mode: preview === 'background' ? 'background' : 'foreground',
        pip: preview === 'pip',
        actions: screenshotRemoteActions,
      })
      setSkins(new URLSearchParams(window.location.search).get('skins') === '1')
      return
    }
    const transport = startGuest(id, {
      onStatus: setStatus,
      onData: (data) => {
        if (isHello(data)) {
          setHello(data)
          setMode(data.mode)
          setPip(data.pip)
        } else if (isPresence(data)) {
          setMode(data.mode)
          setPip(data.pip)
        }
      },
    })
    transportRef.current = transport
    return () => transport.close()
  }, [id])

  function send(action: RemoteAction, extra?: { x?: number; y?: number; click?: boolean }) {
    transportRef.current?.send({
      type: 'command',
      id: action.id,
      text: texts[action.id],
      title: action.id === 'notify' ? titles : undefined,
      value: action.input === 'toggle' ? !action.value : undefined,
      x: extra?.x,
      y: extra?.y,
      click: extra?.click,
    })
  }

  const connected = status === 'connected'
  const modeLabel = mode === 'background' ? 'Bakgrund' : 'Förgrund'
  const prankActions = hello?.actions ?? []
  const sayAction = backgroundActions[backgroundActions.length - 2]
  const notifyAction = backgroundActions[backgroundActions.length - 1]
  const callAction = foregroundActions[10]
  const toastAction = foregroundActions[11]

  return (
    <main className="min-h-screen bg-[#0e0e10] px-4 py-6 text-white">
      <p className="text-xs tracking-[0.2em] text-white/50 uppercase">Fjärrkontroll</p>
      <h1 className="mt-1 text-2xl font-semibold">{hello?.name ?? 'Väntar på pranket'}</h1>
      <p className="mt-2 text-sm" data-testid="remote-status">
        {connected ? 'Ansluten' : 'Frånkopplad'}
      </p>
      <p className="mt-1 text-sm" data-testid="remote-mode">
        Läge: {modeLabel}
        {pip ? ' · flytande fönster' : ''}
      </p>

      <ToolSection
        title="Bakgrund"
        hint="Ljud, tal och riktiga notiser. Sidan ligger bakom."
        enabled={connected && mode === 'background'}
      >
        <div className="grid grid-cols-2 gap-2">
          {backgroundActions
            .filter((action) => action.id.startsWith('sound:'))
            .map((action) => (
              <ToolButton key={action.id} action={action} enabled={connected && mode === 'background'} onSend={() => send(action)} />
            ))}
        </div>
        <TextTool
          action={sayAction}
          text={texts.say}
          enabled={connected && mode === 'background'}
          onText={(value) => setTexts((current) => ({ ...current, say: value }))}
          onSend={() => send(sayAction)}
        />
        <label className="grid gap-2 text-sm text-white/70">
          Notisrubrik
          <input
            value={titles}
            className="min-h-12 rounded-xl border border-white/15 bg-white/5 px-4 text-base text-white"
            onChange={(event) => setTitles(event.target.value)}
          />
        </label>
        <TextTool
          action={notifyAction}
          text={texts.notify}
          enabled={connected && mode === 'background'}
          onText={(value) => setTexts((current) => ({ ...current, notify: value }))}
          onSend={() => send(notifyAction)}
        />
        {prankActions
          .filter((action) => action.mode === 'background')
          .map((action) => (
            <ToolButton
              key={action.id}
              action={action}
              enabled={connected && mode === 'background'}
              onSend={() => send(action)}
            />
          ))}
      </ToolSection>

      <ToolSection
        title="Förgrund"
        hint="Sidan syns, gärna i fullskärm."
        enabled={connected && mode === 'foreground'}
      >
        <Pad
          enabled={connected && mode === 'foreground'}
          onPoint={(x, y, click) => send(foregroundActions[0], { x, y, click })}
        />
        <TextTool
          action={foregroundActions[1]}
          text={texts.typist}
          enabled={connected && mode === 'foreground'}
          onText={(value) => setTexts((current) => ({ ...current, typist: value }))}
          onSend={() => send(foregroundActions[1])}
        />
        <Stick
          enabled={connected && mode === 'foreground'}
          onMove={(x, y) => send(foregroundActions[2], { x, y })}
        />
        <div className="grid grid-cols-2 gap-2">
          {foregroundActions
            .filter((action) => !action.input)
            .map((action) => (
              <ToolButton
                key={action.id}
                action={action}
                enabled={connected && mode === 'foreground'}
                onSend={() => send(action)}
              />
            ))}
        </div>
        <TextTool
          action={callAction}
          text={texts.call}
          enabled={connected && mode === 'foreground'}
          onText={(value) => setTexts((current) => ({ ...current, call: value }))}
          onSend={() => send(callAction)}
        />
        <TextTool
          action={toastAction}
          text={texts['fake-toast']}
          enabled={connected && mode === 'foreground'}
          onText={(value) => setTexts((current) => ({ ...current, 'fake-toast': value }))}
          onSend={() => send(toastAction)}
        />
        {prankActions
          .filter((action) => action.mode === 'foreground')
          .map((action) => (
            <div key={action.id} className="grid gap-2">
              {action.input === 'text' ? (
                <input
                  value={texts[action.id] || ''}
                  placeholder={action.label}
                  disabled={!(connected && mode === 'foreground')}
                  className="min-h-12 rounded-xl border border-white/15 bg-white/5 px-4"
                  onChange={(event) =>
                    setTexts((current) => ({ ...current, [action.id]: event.target.value }))
                  }
                />
              ) : null}
              <ToolButton
                action={action}
                enabled={connected && mode === 'foreground'}
                onSend={() => send(action)}
              />
            </div>
          ))}
      </ToolSection>

      <ToolSection
        title="Flytande fönster"
        hint="Öppnas från datorn med Öppna flytande fönster."
        enabled={connected && pip}
      >
        {pipActions.map((action) => (
          <div key={action.id} className="grid gap-2">
            {action.input === 'text' ? (
              <input
                value={texts[action.id] || ''}
                placeholder="Text på lappen"
                disabled={!(connected && pip)}
                className="min-h-12 rounded-xl border border-white/15 bg-white/5 px-4"
                onChange={(event) =>
                  setTexts((current) => ({ ...current, [action.id]: event.target.value }))
                }
              />
            ) : null}
            <ToolButton action={action} enabled={connected && pip} onSend={() => send(action)} />
          </div>
        ))}
      </ToolSection>

      <div className="mt-8">
        <ToolButton action={exitAction} enabled={connected} onSend={() => send(exitAction)} />
      </div>

      {skins ? (
        <div className="mt-8 grid gap-4" data-testid="pip-skins">
          {['idle', 'teams', 'sticky', 'update', 'fly', 'eyes'].map((skinId) => (
            <iframe
              key={skinId}
              title={skinId}
              className="w-full rounded-xl bg-white"
              style={{ height: skinId === 'idle' ? 48 : 160 }}
              srcDoc={skinMarkup(skinId, 'Kan du komma förbi?')}
            />
          ))}
        </div>
      ) : null}
    </main>
  )
}

function ToolSection(props: { title: string; hint: string; enabled: boolean; children: ReactNode }) {
  return (
    <section className={`mt-8 ${props.enabled ? '' : 'opacity-40'}`}>
      <h2 className="text-sm text-white/70">{props.title}</h2>
      <p className="mt-1 text-xs text-white/40">{props.hint}</p>
      <div className="mt-3 grid gap-3">{props.children}</div>
    </section>
  )
}

function ToolButton(props: { action: RemoteAction; enabled: boolean; onSend: () => void }) {
  const label =
    props.action.input === 'toggle'
      ? `${props.action.label}: ${props.action.value ? 'på' : 'av'}`
      : props.action.label
  return (
    <button
      type="button"
      disabled={!props.enabled}
      className="min-h-14 rounded-2xl bg-white px-4 text-lg font-semibold text-black disabled:cursor-not-allowed"
      onClick={props.onSend}
    >
      {label}
    </button>
  )
}

function TextTool(props: {
  action: RemoteAction
  text: string
  enabled: boolean
  onText: (value: string) => void
  onSend: () => void
}) {
  return (
    <div className="grid gap-2">
      <input
        value={props.text}
        placeholder={props.action.label}
        disabled={!props.enabled}
        className="min-h-12 rounded-xl border border-white/15 bg-white/5 px-4 text-base"
        onChange={(event) => props.onText(event.target.value)}
      />
      <ToolButton action={props.action} enabled={props.enabled} onSend={props.onSend} />
    </div>
  )
}

function point(event: React.PointerEvent<HTMLDivElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  return {
    x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
    y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
  }
}

function Pad(props: { enabled: boolean; onPoint: (x: number, y: number, click: boolean) => void }) {
  return (
    <div
      className="h-44 rounded-2xl bg-white/10"
      onPointerDown={(event) => {
        const spot = point(event)
        props.onPoint(spot.x, spot.y, false)
      }}
      onPointerMove={(event) => {
        if (event.buttons === 0) return
        const spot = point(event)
        props.onPoint(spot.x, spot.y, false)
      }}
      onPointerUp={(event) => {
        const spot = point(event)
        props.onPoint(spot.x, spot.y, true)
      }}
    />
  )
}

function Stick(props: { enabled: boolean; onMove: (x: number, y: number) => void }) {
  return (
    <div
      className="grid h-36 place-items-center rounded-2xl bg-white/10 text-sm text-white/60"
      onPointerDown={(event) => {
        const spot = point(event)
        props.onMove(spot.x * 2 - 1, spot.y * 2 - 1)
      }}
      onPointerMove={(event) => {
        if (event.buttons === 0) return
        const spot = point(event)
        props.onMove(spot.x * 2 - 1, spot.y * 2 - 1)
      }}
      onPointerUp={() => props.onMove(0, 0)}
    >
      Styr flugan
    </div>
  )
}
