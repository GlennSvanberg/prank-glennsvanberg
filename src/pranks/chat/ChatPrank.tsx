import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

import { chatRemoteActions } from '../../remote/catalog'
import { RemoteEffects } from '../../remote/effects'
import { RemoteExtras } from '../../remote/RemoteExtras'
import { RemoteOffer } from '../../remote/RemoteOffer'
import { subscribeCommands } from '../../remote/bus'
import { useRemoteHost } from '../../remote/useRemote'
import { playNotify } from '../audio'
import { SetupFrame, usePrankSession } from '../session'
import { formatHistory, parseHistory } from './history'
import { loadChatScripts } from './loadScripts'
import { pickReply } from './replies'
import type { ChatLine, ShownMessage } from './types'

const scripts = loadChatScripts()
const DEFAULT_SENDER = 'Anna Lindqvist'
const ARM_GRACE_MS = 1800

type SideChat = {
  name: string
  preview: string
  time: string
  group?: boolean
}

const PINNED: SideChat[] = [
  {
    name: 'Projektgrupp Nordstjärnan',
    preview: 'Sara: Kan vi ta status 14:00?',
    time: '09:12',
    group: true,
  },
  {
    name: 'Ledningsgrupp',
    preview: 'Anteckningarna ligger i Delat',
    time: 'igår',
    group: true,
  },
]

const RECENT: SideChat[] = [
  {
    name: 'Erik Holm',
    preview: 'Jag kollar bygget efter lunch',
    time: '08:41',
  },
  { name: 'Sara Bergström', preview: 'Tack, då bokar jag om', time: '08:16' },
  {
    name: 'Mikael Andersson',
    preview: 'Skickar underlaget innan mötet',
    time: '07:55',
  },
  { name: 'IT-support', preview: 'Är din VPN igång?', time: 'igår' },
  {
    name: 'Fikagruppen',
    preview: 'Fredagsbulle i köket',
    time: 'igår',
    group: true,
  },
]

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0].charAt(0)}${parts[parts.length - 1].charAt(0)}`.toUpperCase()
}

function avatarHue(name: string) {
  let hash = 0
  for (const char of name) hash = (hash * 33 + char.charCodeAt(0)) % 360
  return hash
}

function clock(date = new Date()) {
  return date.toLocaleTimeString('sv-SE', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

function todayKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function dayText(label: string) {
  if (label === 'Idag') return 'I dag'
  if (label === 'Igår') return 'I går'
  return label
}

function typingDuration(text: string) {
  if (text.length < 28) return 600 + Math.random() * 700
  return 1000 + Math.random() * 1500
}

export function ChatPrank() {
  const session = usePrankSession()
  const remote = useRemoteHost({
    prank: 'teams',
    name: 'Teams',
    actions: chatRemoteActions,
    onExit: session.exit,
  })
  const first = scripts[0]
  const [scriptId, setScriptId] = useState(first.id)
  const [sender, setSender] = useState(DEFAULT_SENDER)
  const [draft, setDraft] = useState(
    first.messages.map((line) => line.text).join('\n'),
  )
  const [historyDraft, setHistoryDraft] = useState(
    formatHistory(first.history ?? []),
  )
  const selected = scripts.find((script) => script.id === scriptId) ?? first
  const name = sender.trim() || DEFAULT_SENDER
  const lines: ChatLine[] = draft.trim()
    ? draft
        .split('\n')
        .map((text) => text.trim())
        .filter(Boolean)
        .map((text) => ({ text }))
    : selected.messages
  const historyText = historyDraft.trim()
    ? historyDraft
    : formatHistory(selected.history ?? [])

  return (
    <>
      <RemoteEffects live={session.phase === 'live'} />
      {session.phase === 'setup' ? (
        <SetupFrame
          kicker="Teams"
          title="Ett fönster som bara pratar"
          lede="Ett Teams-fönster. Historiken och manuset är redan ifyllda. Nästa steg visar fönstret utan att det lyssnar, så du hinner dra det till rätt skärm. Starta armerar först därefter."
          canStart
          startLabel="Visa fönstret"
          onStart={session.present}
        >
          <label className="grid gap-2 text-sm">
            Avsändare
            <input
              value={sender}
              className="rounded-xl border border-line bg-ink px-3 py-2"
              onChange={(event) => setSender(event.target.value)}
            />
          </label>
          <p className="text-xs text-muted">
            Namnet i chatten. Manusnamnet syns bara på knapparna här. Tömmer du
            fältet används Anna Lindqvist.
          </p>
          <div className="flex flex-wrap gap-2">
            {scripts.map((script) => (
              <button
                key={script.id}
                type="button"
                className={`rounded-full px-3 py-1 text-sm ${scriptId === script.id ? 'bg-amber text-ink' : 'bg-ink'}`}
                onClick={() => {
                  setScriptId(script.id)
                  setDraft(script.messages.map((line) => line.text).join('\n'))
                  setHistoryDraft(formatHistory(script.history ?? []))
                }}
              >
                {script.sender}
              </button>
            ))}
          </div>
          <label className="grid gap-2 text-sm">
            Tidigare konversation
            <textarea
              value={historyDraft}
              rows={6}
              className="rounded-xl border border-line bg-ink px-3 py-2"
              onChange={(event) => setHistoryDraft(event.target.value)}
            />
          </label>
          <p className="text-xs text-muted">
            Förifylld från manuset. En rad per meddelande. Börja med &gt; för
            kollegans egna. Tid i hakparentes, till exempel [igår 16:42]. Tömmer
            du fältet används manusets historik.
          </p>
          <label className="grid gap-2 text-sm">
            Nya meddelanden, en rad per meddelande
            <textarea
              value={draft}
              rows={8}
              className="rounded-xl border border-line bg-ink px-3 py-2"
              onChange={(event) => setDraft(event.target.value)}
            />
          </label>
          <RemoteOffer
            enabled={remote.enabled}
            onEnabled={remote.setEnabled}
            code={remote.code}
            url={remote.url}
            qr={remote.qr}
            status={remote.status}
          />
          <RemoteExtras />
        </SetupFrame>
      ) : (
        <ChatStage
          sender={name}
          lines={lines}
          historyText={historyText}
          armed={session.phase === 'live'}
        />
      )}
      {session.phase === 'place' ? (
        <div className="teams-place" data-testid="teams-place">
          <p>Placera fönstret på rätt plats och tryck Starta för att armera</p>
          <button
            type="button"
            className="is-ghost"
            onClick={() => {
              if (session.fullscreen) {
                void document.exitFullscreen().catch(() => undefined)
                return
              }
              session.enterFullscreen()
            }}
          >
            {session.fullscreen ? 'Avsluta fullskärm' : 'Fullskärm'}
          </button>
          <button
            type="button"
            className="is-go"
            data-testid="arm-prank"
            onClick={() => session.start({ fullscreen: false })}
          >
            Starta
          </button>
        </div>
      ) : null}
    </>
  )
}

function ChatStage(props: {
  sender: string
  lines: ChatLine[]
  historyText: string
  armed: boolean
}) {
  const [messages, setMessages] = useState<ShownMessage[]>(() =>
    parseHistory(props.historyText),
  )
  const [typing, setTyping] = useState(false)
  const [reply, setReply] = useState('')
  const index = useRef(0)
  const timer = useRef(0)
  const lastReply = useRef<string | null>(null)
  const forced = useRef(false)
  const scroller = useRef<HTMLDivElement | null>(null)
  const nextId = useRef(1)
  const linesRef = useRef(props.lines)
  linesRef.current = props.lines
  const pushRef = useRef<(text: string, from: 'them' | 'me') => void>(
    () => undefined,
  )
  const scheduleRef = useRef<(first?: boolean) => void>(() => undefined)

  function clearTimer() {
    window.clearTimeout(timer.current)
  }

  function push(text: string, from: 'them' | 'me') {
    const now = new Date()
    setMessages((current) => [
      ...current,
      {
        id: `m-${nextId.current++}`,
        from,
        text,
        time: clock(now),
        dayKey: todayKey(now),
        dayLabel: 'Idag',
      },
    ])
    if (from === 'them') playNotify()
  }
  pushRef.current = push

  function schedule(first = false) {
    clearTimer()
    const lines = linesRef.current
    if (index.current >= lines.length) return
    const line = lines[index.current]
    const typeFor = typingDuration(line.text)
    let wait: number
    if (line.delayMs !== undefined) wait = line.delayMs
    else if (first) wait = Math.max(200, 1000 + Math.random() * 1000 - typeFor)
    else wait = 2000 + Math.random() * 3000
    timer.current = window.setTimeout(() => {
      if (forced.current) return
      setTyping(true)
      timer.current = window.setTimeout(() => {
        setTyping(false)
        const ready = linesRef.current
        if (index.current >= ready.length) return
        const next = ready[index.current]
        index.current += 1
        pushRef.current(next.text, 'them')
        scheduleRef.current()
      }, typeFor)
    }, wait)
  }
  scheduleRef.current = schedule

  useEffect(() => {
    const previous = document.title
    document.title = `Chatt | ${props.sender} | Microsoft Teams`
    return () => {
      document.title = previous
    }
  }, [props.sender])

  useEffect(() => {
    if (!props.armed) return
    const started = performance.now()
    let tripped = false
    const detach = () => {
      window.removeEventListener('pointermove', begin)
      window.removeEventListener('mousemove', begin)
      window.removeEventListener('keydown', begin)
      window.removeEventListener('touchstart', begin)
    }
    const begin = (event: Event) => {
      if (performance.now() - started < ARM_GRACE_MS) return
      if (tripped) return
      if (
        event instanceof KeyboardEvent &&
        event.ctrlKey &&
        event.shiftKey &&
        event.key === 'Backspace'
      ) {
        return
      }
      tripped = true
      scheduleRef.current(true)
      detach()
    }
    window.addEventListener('pointermove', begin)
    window.addEventListener('mousemove', begin)
    window.addEventListener('keydown', begin)
    window.addEventListener('touchstart', begin)
    return () => {
      clearTimer()
      detach()
    }
  }, [props.armed])

  useEffect(() => {
    return subscribeCommands((command) => {
      if (command.id === 'next') {
        clearTimer()
        setTyping(false)
        const lines = linesRef.current
        if (index.current >= lines.length) return
        const next = lines[index.current]
        index.current += 1
        pushRef.current(next.text, 'them')
        scheduleRef.current()
      } else if (command.id === 'custom' && command.text) {
        pushRef.current(command.text, 'them')
      } else if (command.id === 'history' && command.text) {
        const parsed = parseHistory(command.text)
        if (parsed.length === 0) return
        setMessages((current) => [
          ...current,
          ...parsed.map((item) => ({ ...item, id: `r-${nextId.current++}` })),
        ])
      } else if (command.id === 'typing') {
        forced.current = Boolean(command.value)
        setTyping(Boolean(command.value))
      }
    })
  }, [])

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight })
  }, [messages, typing])

  const last = messages.at(-1)
  const activePreview = last
    ? `${last.from === 'me' ? 'Du: ' : ''}${last.text.replace(/\s+/g, ' ')}`
    : 'Ny konversation'
  const recent = [
    {
      name: props.sender,
      preview: activePreview,
      time: last ? last.time : '',
      active: true,
    },
    ...RECENT.filter((row) => row.name !== props.sender).map((row) => ({
      ...row,
      active: false,
    })),
  ]

  return (
    <main
      className="teams-pop"
      data-testid="chat-stage"
      data-armed={props.armed ? 'yes' : 'no'}
    >
      <h1 className="teams-sr" data-testid="teams-title">
        Chatt | {props.sender} | Microsoft Teams
      </h1>
      <header className="teams-titlebar">
        <div className="teams-title-left">
          <TeamsMark />
          <button
            type="button"
            className="teams-icon-btn"
            aria-label="Tillbaka"
            tabIndex={-1}
          >
            <IconBack />
          </button>
          <button
            type="button"
            className="teams-icon-btn"
            aria-label="Framåt"
            tabIndex={-1}
          >
            <IconForward />
          </button>
        </div>
        <div className="teams-search">
          <IconSearch />
          <span>Sök</span>
        </div>
        <div className="teams-title-right">
          <button
            type="button"
            className="teams-icon-btn"
            aria-label="Fler alternativ"
            tabIndex={-1}
          >
            <IconDots />
          </button>
          <SelfAvatar />
          <span className="teams-window-buttons">
            <button type="button" aria-label="Minimera" tabIndex={-1}>
              <svg viewBox="0 0 10 10">
                <path d="M1 5h8" />
              </svg>
            </button>
            <button type="button" aria-label="Återställ" tabIndex={-1}>
              <svg viewBox="0 0 10 10">
                <rect x="3" y="1" width="6" height="6" />
                <path d="M1 3.2h5.6V9H1z" />
              </svg>
            </button>
            <button
              type="button"
              className="is-close"
              aria-label="Stäng"
              tabIndex={-1}
            >
              <svg viewBox="0 0 10 10">
                <path d="M1.5 1.5l7 7M8.5 1.5l-7 7" />
              </svg>
            </button>
          </span>
        </div>
      </header>
      <div className="teams-body">
        <nav className="teams-rail" aria-label="Appar">
          <button type="button" className="teams-rail-item" tabIndex={-1}>
            <IconBell />
            <span>Aktivitet</span>
            <span className="teams-badge">2</span>
          </button>
          <button
            type="button"
            className="teams-rail-item is-active"
            tabIndex={-1}
            aria-current="page"
          >
            <IconChat filled />
            <span>Chatt</span>
          </button>
          <button type="button" className="teams-rail-item" tabIndex={-1}>
            <IconPeople />
            <span>Teams</span>
          </button>
          <button type="button" className="teams-rail-item" tabIndex={-1}>
            <IconCalendar />
            <span>Kalender</span>
          </button>
          <button type="button" className="teams-rail-item" tabIndex={-1}>
            <IconPhone />
            <span>Samtal</span>
          </button>
          <button type="button" className="teams-rail-item" tabIndex={-1}>
            <IconCloud />
            <span>OneDrive</span>
          </button>
          <button type="button" className="teams-rail-item" tabIndex={-1}>
            <IconApps />
            <span>Appar</span>
          </button>
        </nav>
        <aside className="teams-list" aria-label="Chattlista">
          <div className="teams-list-head">
            <h2>Chatt</h2>
            <div className="teams-list-tools">
              <button
                type="button"
                className="teams-tool"
                aria-label="Filter"
                tabIndex={-1}
              >
                <IconFilter />
              </button>
              <button
                type="button"
                className="teams-tool"
                aria-label="Ny chatt"
                tabIndex={-1}
              >
                <IconCompose />
              </button>
            </div>
          </div>
          <div className="teams-list-scroll">
            <p className="teams-section">
              <IconChevron />
              Fästa
            </p>
            {PINNED.map((row) => (
              <ChatRow key={row.name} row={row} />
            ))}
            <p className="teams-section">
              <IconChevron />
              Senaste
            </p>
            {recent.map((row) => (
              <ChatRow key={row.name} row={row} active={row.active} />
            ))}
          </div>
        </aside>
        <section className="teams-main">
          <header className="teams-chathead">
            <div className="teams-chathead-top">
              <span className="teams-avatar-wrap">
                <PersonAvatar name={props.sender} />
                <span className="teams-presence" />
              </span>
              <h2>{props.sender}</h2>
              <div className="teams-actions">
                <button type="button" aria-label="Videosamtal" tabIndex={-1}>
                  <IconVideo />
                </button>
                <button type="button" aria-label="Samtal" tabIndex={-1}>
                  <IconPhone />
                </button>
                <button type="button" aria-label="Dela skärm" tabIndex={-1}>
                  <IconShare />
                </button>
                <button type="button" aria-label="Lägg till" tabIndex={-1}>
                  <IconAddPerson />
                </button>
              </div>
            </div>
            <nav className="teams-tabs" aria-label="Chattflikar">
              <span className="is-on">Chatt</span>
              <span>Delat</span>
              <span className="is-add" aria-hidden="true">
                +
              </span>
            </nav>
          </header>
          <div ref={scroller} className="teams-thread">
            {messages.map((message, position) => {
              const previous = position > 0 ? messages[position - 1] : null
              const showDay = !previous || previous.dayKey !== message.dayKey
              const follow = Boolean(
                previous && !showDay && previous.from === message.from,
              )
              const mine = message.from === 'me'
              return (
                <div className="teams-block" key={message.id}>
                  {showDay ? (
                    <p className="teams-day">{dayText(message.dayLabel)}</p>
                  ) : null}
                  <article
                    className={
                      mine
                        ? `teams-msg is-me${follow ? ' is-follow' : ''}`
                        : `teams-msg${follow ? ' is-follow' : ''}`
                    }
                    data-testid="teams-message"
                  >
                    {mine ? null : follow ? (
                      <span className="teams-avatar-spacer" />
                    ) : (
                      <PersonAvatar name={props.sender} />
                    )}
                    <div className="teams-msg-body">
                      {follow && !mine ? null : (
                        <p className="teams-meta">
                          {mine ? null : <strong>{props.sender}</strong>}
                          <time>{message.time}</time>
                          {mine ? <ReadMark /> : null}
                        </p>
                      )}
                      <p className="teams-bubble">{message.text}</p>
                    </div>
                  </article>
                </div>
              )
            })}
          </div>
          {typing ? (
            <p className="teams-typing" aria-label={`${props.sender} skriver`}>
              {props.sender} skriver
              <span>
                <i />
                <i />
                <i />
              </span>
            </p>
          ) : null}
          <form
            className="teams-compose"
            onSubmit={(event) => {
              event.preventDefault()
              const text = reply.trim()
              if (!text) return
              push(text, 'me')
              setReply('')
              const answer = pickReply(lastReply.current)
              lastReply.current = answer
              window.setTimeout(
                () => {
                  setTyping(true)
                  window.setTimeout(() => {
                    setTyping(false)
                    push(answer, 'them')
                  }, typingDuration(answer))
                },
                2000 + Math.random() * 1500,
              )
            }}
          >
            <textarea
              value={reply}
              rows={2}
              placeholder="Skriv ett meddelande"
              onChange={(event) => setReply(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  event.currentTarget.form?.requestSubmit()
                }
              }}
            />
            <div className="teams-compose-bar">
              <span>
                <button type="button" aria-label="Formatering" tabIndex={-1}>
                  <IconFormat />
                </button>
                <button type="button" aria-label="Emoji" tabIndex={-1}>
                  <IconEmoji />
                </button>
                <button type="button" aria-label="GIF" tabIndex={-1}>
                  <IconGif />
                </button>
                <button type="button" aria-label="Dekal" tabIndex={-1}>
                  <IconSticker />
                </button>
                <button type="button" aria-label="Bifoga" tabIndex={-1}>
                  <IconAttach />
                </button>
                <button type="button" aria-label="Fler åtgärder" tabIndex={-1}>
                  <IconPlus />
                </button>
              </span>
              <button
                type="submit"
                aria-label="Skicka"
                className={reply.trim() ? 'teams-send is-ready' : 'teams-send'}
              >
                <IconSend />
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  )
}

function ChatRow({ row, active = false }: { row: SideChat; active?: boolean }) {
  return (
    <div
      className={active ? 'teams-row is-active' : 'teams-row'}
      aria-current={active ? 'true' : undefined}
    >
      <span className="teams-avatar-wrap">
        <PersonAvatar name={row.name} />
        {row.group ? null : <span className="teams-presence" />}
      </span>
      <div className="teams-row-copy">
        <div className="teams-row-top">
          <span className="teams-row-name">{row.name}</span>
          <time className="teams-row-time">{row.time}</time>
        </div>
        <p className="teams-row-preview">{row.preview}</p>
      </div>
    </div>
  )
}

function PersonAvatar({ name }: { name: string }) {
  const hue = avatarHue(name)
  return (
    <div
      className="teams-avatar"
      style={{ background: `hsl(${hue} 42% 40%)` }}
      aria-hidden="true"
    >
      <strong>{initials(name)}</strong>
    </div>
  )
}

function TeamsMark() {
  return (
    <svg className="teams-logo" viewBox="0 0 20 20" aria-hidden="true">
      <rect width="20" height="20" rx="4" fill="#5b5fc7" />
      <circle cx="13.5" cy="7" r="1.7" fill="#c5c7f5" />
      <path
        d="M10.6 15.3c.3-1.9 1.5-3 3-3 1.3 0 2.3.8 2.8 2.6"
        fill="#c5c7f5"
      />
      <circle cx="8" cy="8" r="2.2" fill="#fff" />
      <path d="M3.4 15.8c.6-2.7 2.4-4.1 4.6-4.1s3.9 1.3 4.5 3.8" fill="#fff" />
    </svg>
  )
}

function SelfAvatar() {
  return (
    <div className="teams-self" aria-hidden="true">
      <svg viewBox="0 0 28 28">
        <circle cx="14" cy="14" r="14" fill="#5b5fc7" />
        <circle cx="14" cy="11" r="4" fill="#fff" />
        <path
          d="M6.4 22.4c1.2-3.5 3.8-5.1 7.6-5.1s6.4 1.6 7.6 5.1"
          fill="#fff"
        />
      </svg>
      <span className="teams-presence" />
    </div>
  )
}

function ReadMark() {
  return (
    <svg className="teams-read" viewBox="0 0 16 16" aria-hidden="true">
      <path d="M1.6 8.3 4.1 10.8 8.2 5.6" />
      <path d="M5.8 8.7 8.2 11.2 14.2 4.8" />
    </svg>
  )
}

function Icon({
  children,
  className = 'teams-icon',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <svg viewBox="0 0 20 20" className={className} aria-hidden="true">
      {children}
    </svg>
  )
}

function IconBack() {
  return (
    <Icon>
      <path d="M12.2 4.5 7 10l5.2 5.5" />
    </Icon>
  )
}
function IconForward() {
  return (
    <Icon>
      <path d="M7.8 4.5 13 10l-5.2 5.5" />
    </Icon>
  )
}
function IconSearch() {
  return (
    <Icon>
      <circle cx="8.6" cy="8.6" r="4.2" />
      <path d="m12 12 3.4 3.4" />
    </Icon>
  )
}
function IconDots() {
  return (
    <svg className="teams-dots" viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="5" cy="10" r="1.15" />
      <circle cx="10" cy="10" r="1.15" />
      <circle cx="15" cy="10" r="1.15" />
    </svg>
  )
}
function IconChevron() {
  return (
    <svg className="teams-chevron" viewBox="0 0 12 12" aria-hidden="true">
      <path d="M2.2 4.4 6 8l3.8-3.6" />
    </svg>
  )
}
function IconBell() {
  return (
    <Icon>
      <path d="M5 8.2a5 5 0 0 1 10 0c0 3.1 1 4.3 1 4.3H4s1-1.2 1-4.3z" />
      <path d="M8.2 15.2a1.8 1.8 0 0 0 3.6 0" />
    </Icon>
  )
}
function IconChat({ filled = false }: { filled?: boolean }) {
  if (filled) {
    return (
      <svg
        className="teams-icon is-fill"
        viewBox="0 0 20 20"
        aria-hidden="true"
      >
        <path d="M4 4.2h12.2A1.8 1.8 0 0 1 18 6v6.6a1.8 1.8 0 0 1-1.8 1.8H8.2L4 17.6V4.2z" />
      </svg>
    )
  }
  return (
    <Icon>
      <path d="M4.2 4.6h11.6A1.4 1.4 0 0 1 17.2 6v6.4a1.4 1.4 0 0 1-1.4 1.4H8.1L4.2 16.8V4.6z" />
    </Icon>
  )
}
function IconPeople() {
  return (
    <Icon>
      <circle cx="8" cy="7.2" r="2.1" />
      <circle cx="13.6" cy="8" r="1.6" />
      <path d="M3.8 15.2c.6-2.3 2.2-3.4 4.2-3.4s3.6 1.1 4.2 3.4" />
      <path d="M12.4 12.1c1.1-.4 2.2-.3 3.1.5.8.8 1.2 1.7 1.3 2.6" />
    </Icon>
  )
}
function IconCalendar() {
  return (
    <Icon>
      <rect x="3.5" y="4.5" width="13" height="12" rx="1.6" />
      <path d="M3.5 8.2h13M7 3.2v2.6M13 3.2v2.6" />
    </Icon>
  )
}
function IconPhone() {
  return (
    <Icon>
      <path d="M6.2 3.6h2l1 2.4-1.4.9a8.2 8.2 0 0 0 3.7 3.7l.9-1.4 2.4 1v2c0 .7-.6 1.2-1.2 1.1A11 11 0 0 1 5.1 4.8c-.1-.6.4-1.2 1.1-1.2z" />
    </Icon>
  )
}
function IconCloud() {
  return (
    <Icon>
      <path d="M7.2 15.2h6.6a2.8 2.8 0 0 0 .4-5.6 4 4 0 0 0-7.6 1.3 2.4 2.4 0 0 0 .6 4.3z" />
    </Icon>
  )
}
function IconApps() {
  return (
    <Icon>
      <rect x="3.4" y="3.4" width="5.4" height="5.4" rx="1" />
      <rect x="11.2" y="3.4" width="5.4" height="5.4" rx="1" />
      <rect x="3.4" y="11.2" width="5.4" height="5.4" rx="1" />
      <rect x="11.2" y="11.2" width="5.4" height="5.4" rx="1" />
    </Icon>
  )
}
function IconFilter() {
  return (
    <Icon>
      <path d="M3.4 4.6h13.2L12 10.2v4.4l-4-1.5V10.2z" />
    </Icon>
  )
}
function IconCompose() {
  return (
    <Icon>
      <path d="M11.2 3.8 16 8.6 8.2 16.4H3.6v-4.6z" />
      <path d="M3.6 16.6h12.6" />
    </Icon>
  )
}
function IconVideo() {
  return (
    <Icon>
      <rect x="2.2" y="5" width="10.2" height="10" rx="1.4" />
      <path d="M12.4 8.4 17.6 5.8v8.4l-5.2-2.6z" />
    </Icon>
  )
}
function IconShare() {
  return (
    <Icon>
      <rect x="3" y="4.2" width="14" height="9.2" rx="1.3" />
      <path d="M10 7.2v4.2M8.2 8.8 10 7l1.8 1.8" />
    </Icon>
  )
}
function IconAddPerson() {
  return (
    <Icon>
      <circle cx="8" cy="7.4" r="2.2" />
      <path d="M3.6 15.2c.7-2.4 2.3-3.5 4.4-3.5s3.7 1.1 4.4 3.5" />
      <path d="M15 6.2v4.6M12.7 8.5h4.6" />
    </Icon>
  )
}
function IconFormat() {
  return (
    <Icon>
      <path d="M6 15.2 9.1 4.8h1.8l3.1 10.4" />
      <path d="M7.4 11.4h5.2" />
    </Icon>
  )
}
function IconEmoji() {
  return (
    <Icon>
      <circle cx="10" cy="10" r="6.2" />
      <path d="M7.4 8.6h.1M12.5 8.6h.1M7.5 11.6c.7 1.2 1.5 1.8 2.5 1.8s1.8-.6 2.5-1.8" />
    </Icon>
  )
}
function IconGif() {
  return (
    <svg
      className="teams-icon teams-gif"
      viewBox="0 0 20 20"
      aria-hidden="true"
    >
      <rect x="2" y="4.6" width="16" height="10.8" rx="1.6" />
      <text x="10" y="12.6" textAnchor="middle">
        GIF
      </text>
    </svg>
  )
}
function IconSticker() {
  return (
    <Icon>
      <path d="M4 4.2h8.2L16 8v7.8H4z" />
      <path d="M12.2 4.4V8H16" />
      <path d="M7.4 11.2h.1M12.2 11.2h.1M8 13.2c.5.6 1.1.9 2 .9s1.5-.3 2-.9" />
    </Icon>
  )
}
function IconAttach() {
  return (
    <Icon>
      <path d="M8 13.8 12.6 9.2a2.1 2.1 0 0 0-3-3L5.2 10.6a3.2 3.2 0 0 0 4.5 4.5l4.8-4.8" />
    </Icon>
  )
}
function IconPlus() {
  return (
    <Icon>
      <path d="M10 4.2v11.6M4.2 10h11.6" />
    </Icon>
  )
}
function IconSend() {
  return (
    <Icon>
      <path d="M3.4 10 16.6 3.6 11.8 16.4 9.6 11.2 3.4 10z" />
    </Icon>
  )
}
