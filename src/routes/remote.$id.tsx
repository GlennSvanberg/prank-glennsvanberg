import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'
import type { PointerEvent } from 'react'

import {
  callActions,
  chatRemoteActions,
  exitAction,
  hejaRemoteActions,
  jumpscareRemoteActions,
  ljudboardActions,
  sabotageActions,
  screenshotRemoteActions,
  stangRemoteActions,
  typistActions,
  updateRemoteActions,
  windowActions,
} from '@/remote/catalog'
import { skinMarkup } from '@/remote/pip'
import type { RemoteTransport } from '@/remote/transport'
import { startGuest } from '@/remote/transport'
import type {
  HelloMessage,
  LinkStatus,
  PresenceMessage,
  RemoteAction,
} from '@/remote/types'

export const Route = createFileRoute('/remote/$id')({
  component: RemotePage,
  head: () => ({ meta: [{ title: 'Fjärrkontroll' }] }),
})

const previews: Record<string, { name: string; actions: RemoteAction[] }> = {
  background: { name: 'Ljudboard', actions: ljudboardActions },
  foreground: { name: 'Skärmsabotage', actions: sabotageActions },
  pip: { name: 'Flytande fönster', actions: windowActions },
  ljudboard: { name: 'Ljudboard', actions: ljudboardActions },
  skarmsabotage: { name: 'Skärmsabotage', actions: sabotageActions },
  spokskrivare: { name: 'Spökskrivare', actions: typistActions },
  samtal: { name: 'Falskt Teams-samtal', actions: callActions },
  fonster: { name: 'Flytande fönster', actions: windowActions },
  skarmdump: { name: 'Skärmdump', actions: screenshotRemoteActions },
  uppdatering: { name: 'Uppdatering', actions: updateRemoteActions },
  stang: { name: 'Stängknappen', actions: stangRemoteActions },
  jumpscare: { name: 'Jumpscare', actions: jumpscareRemoteActions },
  teams: { name: 'Teams', actions: chatRemoteActions },
  hejaklacken: { name: 'Hejaklacken', actions: hejaRemoteActions },
}

function isHello(value: unknown): value is HelloMessage {
  if (typeof value !== 'object' || value === null) return false
  const record = value as { type?: unknown; actions?: unknown }
  return record.type === 'hello' && Array.isArray(record.actions)
}

function isPresence(value: unknown): value is PresenceMessage {
  if (typeof value !== 'object' || value === null) return false
  const record = value as { type?: unknown; mode?: unknown }
  return (
    record.type === 'presence' &&
    (record.mode === 'background' || record.mode === 'foreground')
  )
}

function RemotePage() {
  const { id } = Route.useParams()
  const [status, setStatus] = useState<LinkStatus>('connecting')
  const [hello, setHello] = useState<HelloMessage | null>(null)
  const [texts, setTexts] = useState<Record<string, string>>({
    say: '',
    notify: 'Har du en minut?',
    typist: '',
    call: 'Chefen',
    'fake-toast': 'Möte om 2 minuter',
    'pip:sticky': '',
  })
  const [titles, setTitles] = useState('Microsoft Teams')
  const [skins, setSkins] = useState(false)
  const transportRef = useRef<RemoteTransport | null>(null)

  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const preview = params.get('preview')
    const profile = preview ? previews[preview] : undefined
    if (profile) {
      setStatus('connected')
      setHello({
        type: 'hello',
        prank: preview ?? 'preview',
        name: profile.name,
        mode:
          preview === 'background' || preview === 'ljudboard'
            ? 'background'
            : 'foreground',
        pip: preview === 'pip' || preview === 'fonster',
        actions: profile.actions,
      })
      setSkins(params.get('skins') === '1')
      return
    }
    const transport = startGuest(id, {
      onStatus: setStatus,
      onData: (data) => {
        if (isHello(data)) setHello(data)
        else if (isPresence(data)) {
          setHello((current) =>
            current ? { ...current, mode: data.mode, pip: data.pip } : current,
          )
        }
      },
    })
    transportRef.current = transport
    return () => transport.close()
  }, [id])

  function send(
    action: RemoteAction,
    extra?: { x?: number; y?: number; click?: boolean },
  ) {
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
  const actions = hello?.actions ?? []

  return (
    <main className="min-h-screen bg-[#0e0e10] px-4 py-6 text-white">
      <h1 className="text-3xl font-semibold tracking-tight">
        {hello?.name ?? 'Väntar'}
      </h1>
      <p className="mt-2 text-sm text-white/70" data-testid="remote-status">
        {connected ? 'Ansluten' : 'Frånkopplad'}
      </p>
      {actions.length > 0 ? (
        <div className="mt-6 grid gap-3">
          {groupActions(actions).map((group, index) =>
            group.kind === 'buttons' ? (
              <div key={index} className="grid grid-cols-2 gap-2">
                {group.items.map((action) => (
                  <div
                    key={action.id}
                    className={
                      group.items.length === 1 ? 'col-span-2' : undefined
                    }
                  >
                    <ToolButton
                      action={action}
                      enabled={connected}
                      onSend={() => send(action)}
                    />
                  </div>
                ))}
              </div>
            ) : (
              <ActionControl
                key={group.item.id}
                action={group.item}
                enabled={connected}
                text={texts[group.item.id] ?? ''}
                title={titles}
                onText={(value) =>
                  setTexts((current) => ({
                    ...current,
                    [group.item.id]: value,
                  }))
                }
                onTitle={setTitles}
                onSend={(extra) => send(group.item, extra)}
              />
            ),
          )}
        </div>
      ) : null}
      <div className="mt-8">
        <ToolButton
          action={exitAction}
          enabled={connected}
          tone="quiet"
          onSend={() => send(exitAction)}
        />
      </div>
      {skins ? (
        <div className="mt-8 grid gap-4" data-testid="pip-skins">
          {['idle', 'teams', 'sticky', 'update', 'fly', 'eyes'].map(
            (skinId) => (
              <iframe
                key={skinId}
                title={skinId}
                className="w-full rounded-xl bg-white"
                style={{ height: skinId === 'idle' ? 48 : 160 }}
                srcDoc={skinMarkup(skinId, 'Kan du komma förbi?')}
              />
            ),
          )}
        </div>
      ) : null}
    </main>
  )
}

type ActionGroup =
  | { kind: 'buttons'; items: RemoteAction[] }
  | { kind: 'single'; item: RemoteAction }

function groupActions(actions: RemoteAction[]): ActionGroup[] {
  const groups: ActionGroup[] = []
  for (const action of actions) {
    if (action.id === 'exit') continue
    const button = !action.input || action.input === 'toggle'
    const last = groups.at(-1)
    if (button && last?.kind === 'buttons') last.items.push(action)
    else if (button) groups.push({ kind: 'buttons', items: [action] })
    else groups.push({ kind: 'single', item: action })
  }
  return groups
}

function ActionControl(props: {
  action: RemoteAction
  enabled: boolean
  text: string
  title: string
  onText: (value: string) => void
  onTitle: (value: string) => void
  onSend: (extra?: { x?: number; y?: number; click?: boolean }) => void
}) {
  if (props.action.input === 'pad') {
    return (
      <div className="grid gap-2">
        <p className="text-sm text-white/60">{props.action.label}</p>
        <Pad
          enabled={props.enabled}
          onPoint={(x, y, click) => props.onSend({ x, y, click })}
        />
      </div>
    )
  }
  if (props.action.input === 'stick') {
    return (
      <div className="grid gap-2">
        <p className="text-sm text-white/60">{props.action.label}</p>
        <Stick
          enabled={props.enabled}
          onMove={(x, y) => props.onSend({ x, y })}
        />
      </div>
    )
  }
  return (
    <div className="grid gap-2">
      {props.action.id === 'notify' ? (
        <input
          value={props.title}
          aria-label="Rubrik"
          placeholder="Rubrik"
          disabled={!props.enabled}
          className="min-h-12 rounded-xl border border-white/15 bg-white/5 px-4 text-base"
          onChange={(event) => props.onTitle(event.target.value)}
        />
      ) : null}
      <TextTool
        action={props.action}
        text={props.text}
        enabled={props.enabled}
        onText={props.onText}
        onSend={() => props.onSend()}
      />
    </div>
  )
}

function ToolButton(props: {
  action: RemoteAction
  enabled: boolean
  onSend: () => void
  tone?: 'quiet'
}) {
  const label =
    props.action.input === 'toggle'
      ? `${props.action.label}: ${props.action.value ? 'på' : 'av'}`
      : props.action.label
  const tone =
    props.tone === 'quiet'
      ? 'border border-white/20 bg-transparent text-white'
      : 'bg-white text-black'
  return (
    <button
      type="button"
      disabled={!props.enabled}
      className={`min-h-14 w-full rounded-2xl px-4 text-lg font-semibold disabled:cursor-not-allowed disabled:opacity-40 ${tone}`}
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
      <ToolButton
        action={props.action}
        enabled={props.enabled}
        onSend={props.onSend}
      />
    </div>
  )
}

function point(event: PointerEvent<HTMLDivElement>) {
  const rect = event.currentTarget.getBoundingClientRect()
  return {
    x: Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
    y: Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height)),
  }
}

function Pad(props: {
  enabled: boolean
  onPoint: (x: number, y: number, click: boolean) => void
}) {
  return (
    <div
      className={`h-44 rounded-2xl bg-white/10 ${props.enabled ? '' : 'opacity-40'}`}
      onPointerDown={(event) => {
        if (!props.enabled) return
        const spot = point(event)
        props.onPoint(spot.x, spot.y, false)
      }}
      onPointerMove={(event) => {
        if (!props.enabled || event.buttons === 0) return
        const spot = point(event)
        props.onPoint(spot.x, spot.y, false)
      }}
      onPointerUp={(event) => {
        if (!props.enabled) return
        const spot = point(event)
        props.onPoint(spot.x, spot.y, true)
      }}
    />
  )
}

function Stick(props: {
  enabled: boolean
  onMove: (x: number, y: number) => void
}) {
  return (
    <div
      className={`h-36 rounded-2xl bg-white/10 ${props.enabled ? '' : 'opacity-40'}`}
      onPointerDown={(event) => {
        if (!props.enabled) return
        const spot = point(event)
        props.onMove(spot.x * 2 - 1, spot.y * 2 - 1)
      }}
      onPointerMove={(event) => {
        if (!props.enabled || event.buttons === 0) return
        const spot = point(event)
        props.onMove(spot.x * 2 - 1, spot.y * 2 - 1)
      }}
      onPointerUp={() => {
        if (!props.enabled) return
        props.onMove(0, 0)
      }}
    />
  )
}
