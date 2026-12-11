import { createFileRoute } from '@tanstack/react-router'
import { useEffect, useRef, useState } from 'react'

import {
  chatRemoteActions,
  exitAction,
  hejaRemoteActions,
  jumpscareRemoteActions,
  ljudboardActions,
  screenshotRemoteActions,
  stangRemoteActions,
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
  pip: { name: 'Flytande fönster', actions: windowActions },
  ljudboard: { name: 'Ljudboard', actions: ljudboardActions },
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

  function send(action: RemoteAction) {
    transportRef.current?.send({
      type: 'command',
      id: action.id,
      text: texts[action.id],
      title: action.id === 'notify' ? titles : undefined,
      value: action.input === 'toggle' ? !action.value : undefined,
    })
  }

  const connected = status === 'connected'
  const actions = hello?.actions ?? []

  return (
    <main className="ui console">
      <div className="console-body">
        <header className="console-head">
          <div>
            <p className="console-kicker">Fjärr</p>
            <h1>{hello?.name ?? 'Väntar'}</h1>
          </div>
          <p
            className={connected ? 'led-readout is-on' : 'led-readout is-wait'}
            data-testid="remote-status"
          >
            <i className="led" aria-hidden="true" />
            {connected ? 'Ansluten' : 'Frånkopplad'}
          </p>
        </header>
        {actions.length > 0 ? (
          <div className="console-keys">
            {groupActions(actions).map((group, index) =>
              group.kind === 'buttons' ? (
                <div key={index} className="pair">
                  {group.items.map((action) => (
                    <div
                      key={action.id}
                      className={group.items.length === 1 ? 'solo' : undefined}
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
                  onSend={() => send(group.item)}
                />
              ),
            )}
          </div>
        ) : null}
        <div className="console-keys">
          <ToolButton
            action={exitAction}
            enabled={connected}
            tone="quiet"
            onSend={() => send(exitAction)}
          />
        </div>
        {skins ? (
          <div className="console-keys" data-testid="pip-skins">
            {['idle', 'teams', 'sticky', 'update', 'fly', 'eyes'].map(
              (skinId) => (
                <iframe
                  key={skinId}
                  title={skinId}
                  className="w-full bg-white"
                  style={{ height: skinId === 'idle' ? 48 : 160 }}
                  srcDoc={skinMarkup(skinId, 'Kan du komma förbi?')}
                />
              ),
            )}
          </div>
        ) : null}
      </div>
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
  onSend: () => void
}) {
  return (
    <div className="grid gap-2">
      {props.action.id === 'notify' ? (
        <input
          value={props.title}
          aria-label="Rubrik"
          placeholder="Rubrik"
          disabled={!props.enabled}
          className="ink-input"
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
  const tone = props.tone === 'quiet' ? 'key key-quiet' : 'key'
  return (
    <button
      type="button"
      disabled={!props.enabled}
      className={`${tone} w-full`}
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
        className="ink-input"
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
