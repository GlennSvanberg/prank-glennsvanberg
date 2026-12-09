import { useEffect, useRef, useState } from 'react'

import { chatRemoteActions } from '../../remote/catalog'
import { RemoteEffects } from '../../remote/effects'
import { RemoteExtras } from '../../remote/RemoteExtras'
import { RemoteOffer } from '../../remote/RemoteOffer'
import { subscribeCommands } from '../../remote/bus'
import { useRemoteHost } from '../../remote/useRemote'
import { playNotify } from '../audio'
import { PrankChrome, SetupFrame, usePrankSession } from '../session'
import { formatHistory, parseHistory } from './history'
import { loadChatScripts } from './loadScripts'
import { pickReply } from './replies'
import type { ChatLine, ShownMessage } from './types'

const scripts = loadChatScripts()
const DEFAULT_SENDER = 'Anna Lindqvist'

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
  return date.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })
}

function todayKey(date = new Date()) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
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
  const [draft, setDraft] = useState(first.messages.map((line) => line.text).join('\n'))
  const [historyDraft, setHistoryDraft] = useState(formatHistory(first.history ?? []))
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
          lede="Ett maximerat Teams-fönster. Historiken och manuset är redan ifyllda. Starta räcker. Bara namnet behöver ändras om du vill."
          canStart
          onStart={session.start}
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
            Namnet i chatten. Manusnamnet syns bara på knapparna här. Tömmer du fältet
            används Anna Lindqvist.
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
            Förifylld från manuset. En rad per meddelande. Börja med &gt; för kollegans egna.
            Tid i hakparentes, till exempel [igår 16:42]. Tömmer du fältet används manusets historik.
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
        <ChatStage sender={name} lines={lines} historyText={historyText} />
      )}
      <PrankChrome fullscreen={session.fullscreen} onExit={session.exit} onRefull={session.enterFullscreen} />
    </>
  )
}

function ChatStage(props: { sender: string; lines: ChatLine[]; historyText: string }) {
  const [messages, setMessages] = useState<ShownMessage[]>(() => parseHistory(props.historyText))
  const [typing, setTyping] = useState(false)
  const [reply, setReply] = useState('')
  const index = useRef(0)
  const timer = useRef(0)
  const lastReply = useRef<string | null>(null)
  const forced = useRef(false)
  const scroller = useRef<HTMLDivElement | null>(null)
  const nextId = useRef(1)

  function push(text: string, from: 'them' | 'me', historic = false) {
    const now = new Date()
    setMessages((current) => [
      ...current,
      {
        id: historic ? `r-${nextId.current++}` : `m-${nextId.current++}`,
        from,
        text,
        time: clock(now),
        dayKey: todayKey(now),
        dayLabel: 'Idag',
      },
    ])
    if (from === 'them' && !historic) playNotify()
  }

  function clearTimer() {
    window.clearTimeout(timer.current)
  }

  function schedule(first = false) {
    clearTimer()
    if (index.current >= props.lines.length) return
    const line = props.lines[index.current]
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
        if (index.current >= props.lines.length) return
        const next = props.lines[index.current]
        index.current += 1
        push(next.text, 'them')
        schedule()
      }, typeFor)
    }, wait)
  }

  useEffect(() => {
    const started = performance.now()
    const begin = () => {
      if (performance.now() - started < 800) return
      schedule(true)
      window.removeEventListener('pointermove', begin)
      window.removeEventListener('mousemove', begin)
      window.removeEventListener('keydown', begin)
      window.removeEventListener('touchstart', begin)
    }
    window.addEventListener('pointermove', begin)
    window.addEventListener('mousemove', begin)
    window.addEventListener('keydown', begin)
    window.addEventListener('touchstart', begin)
    return () => {
      clearTimer()
      window.removeEventListener('pointermove', begin)
      window.removeEventListener('mousemove', begin)
      window.removeEventListener('keydown', begin)
      window.removeEventListener('touchstart', begin)
    }
  }, [])

  useEffect(() => {
    return subscribeCommands((command) => {
      if (command.id === 'next') {
        clearTimer()
        setTyping(false)
        if (index.current >= props.lines.length) return
        const next = props.lines[index.current]
        index.current += 1
        push(next.text, 'them')
        schedule()
      } else if (command.id === 'custom' && command.text) {
        push(command.text, 'them')
      } else if (command.id === 'history' && command.text) {
        const parsed = parseHistory(command.text)
        if (parsed.length === 0) return
        setMessages((current) => [...current, ...parsed.map((item) => ({ ...item, id: `r-${nextId.current++}` }))])
      } else if (command.id === 'typing') {
        forced.current = Boolean(command.value)
        setTyping(Boolean(command.value))
      }
    })
  }, [props.lines])

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight })
  }, [messages, typing])

  const hue = avatarHue(props.sender)
  const letters = initials(props.sender)

  return (
    <main className="teams-pop" data-testid="chat-stage">
      <section className="teams-window">
        <header className="teams-titlebar">
          <TeamsMark />
          <h1 className="teams-caption" data-testid="teams-title">
            Chatt | {props.sender} | Microsoft Teams
          </h1>
          <span className="teams-window-buttons">
            <button type="button" aria-label="Minimera" tabIndex={-1}>
              <svg viewBox="0 0 10 10">
                <path d="M1 5h8" />
              </svg>
            </button>
            <button type="button" aria-label="Återställ" tabIndex={-1}>
              <svg viewBox="0 0 10 10">
                <rect x="2.2" y="0.8" width="6.2" height="6.2" />
                <path d="M1.2 3.2h5.4V8.6H1.2z" />
              </svg>
            </button>
            <button type="button" className="is-close" aria-label="Stäng" tabIndex={-1}>
              <svg viewBox="0 0 10 10">
                <path d="M2 2l6 6M8 2L2 8" />
              </svg>
            </button>
          </span>
        </header>
        <div className="teams-person">
          <div
            className="teams-avatar"
            aria-hidden="true"
            style={{
              background: `radial-gradient(circle at 32% 28%, hsl(${hue} 48% 72%), hsl(${hue} 42% 42%) 62%, hsl(${hue} 36% 28%))`,
            }}
          >
            <svg viewBox="0 0 40 40" className="teams-avatar-face">
              <ellipse cx="20" cy="36" rx="13" ry="9" fill={`hsl(${hue} 28% 22%)`} />
              <circle cx="20" cy="17" r="8" fill={`hsl(${hue} 32% 78%)`} />
              <path d="M12 16c1-8 15-9 16 0-2-4-14-4-16 0z" fill={`hsl(${hue} 22% 18%)`} />
            </svg>
            <strong>{letters}</strong>
            <span />
          </div>
          <p className="teams-person-name">{props.sender}</p>
          <div className="teams-actions">
            <IconVideo />
            <IconCall />
            <IconShare />
          </div>
        </div>
        <nav className="teams-tabs">
          <span className="is-on">Chatt</span>
          <span>Filer</span>
          <span>Foton</span>
        </nav>
        <div ref={scroller} className="teams-thread">
          {messages.map((message, position) => {
            const showDay = position === 0 || messages[position - 1].dayKey !== message.dayKey
            const mine = message.from === 'me'
            return (
              <div key={message.id} className="contents">
                {showDay ? <p className="teams-day">{message.dayLabel}</p> : null}
                <article className={mine ? 'teams-msg is-me' : 'teams-msg'}>
                  <p className="teams-meta">
                    {mine ? null : <strong>{props.sender}</strong>}
                    <time>{message.time}</time>
                  </p>
                  <p className="teams-bubble">{message.text}</p>
                </article>
              </div>
            )
          })}
          {typing ? (
            <p className="teams-typing">
              {props.sender} skriver…
              <span>
                <i />
                <i />
                <i />
              </span>
            </p>
          ) : null}
        </div>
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
            window.setTimeout(() => {
              setTyping(true)
              window.setTimeout(() => {
                setTyping(false)
                push(answer, 'them')
              }, typingDuration(answer))
            }, 2000 + Math.random() * 1500)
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
              <IconFormat />
              <IconEmoji />
              <IconGif />
              <IconAttach />
              <IconPlus />
            </span>
            <button type="submit" aria-label="Skicka" className={reply.trim() ? 'is-ready' : ''}>
              <IconSend />
            </button>
          </div>
        </form>
      </section>
    </main>
  )
}

function TeamsMark() {
  return (
    <svg className="teams-logo" viewBox="0 0 16 16" aria-hidden="true">
      <rect width="16" height="16" rx="3" fill="#5b5fc7" />
      <circle cx="6" cy="6" r="2.1" fill="#fff" />
      <circle cx="11" cy="5.2" r="1.5" fill="#c5c7f5" />
      <path d="M3.2 12.4c.6-2 2.2-3 4-3s3.2 1 3.6 3" fill="#fff" />
    </svg>
  )
}

function IconVideo() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <rect x="2" y="5" width="11" height="10" rx="1.5" />
      <path d="M13 8.2 18 5.5v9L13 11.8z" />
    </svg>
  )
}
function IconCall() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M5.2 3.4h2.2l1.1 2.6-1.5 1a9 9 0 0 0 4 4l1-1.5 2.6 1.1v2.2c0 .7-.6 1.3-1.3 1.2A12.2 12.2 0 0 1 4 4.7c-.1-.7.5-1.3 1.2-1.3z" />
    </svg>
  )
}
function IconShare() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <rect x="3" y="4" width="10" height="8" rx="1" />
      <path d="M12 8.5h3.2L12 12V8.5zM6 14h8v2H6z" />
    </svg>
  )
}
function IconFormat() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M6 15 9.2 5h1.6L14 15h-1.6l-.6-1.8H8.2L7.6 15H6zm2.6-3.2h2.8L10 7.2 8.6 11.8z" />
    </svg>
  )
}
function IconEmoji() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <circle cx="10" cy="10" r="7" />
      <path d="M7.2 8.2h.2M12.6 8.2h.2M7.4 11.6c.7 1.2 1.6 1.8 2.6 1.8s1.9-.6 2.6-1.8" />
    </svg>
  )
}
function IconGif() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <rect x="2" y="5" width="16" height="10" rx="1.5" />
      <path d="M5.2 12.2V8h2.2M5.2 10.1h1.6M9.2 8v4.2M12.2 8.2h2.4M12.2 8v4.2M12.2 10.2h2" />
    </svg>
  )
}
function IconAttach() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M8.2 13.6 13 8.8a2.2 2.2 0 0 0-3.1-3.1L5.2 10.4a3.4 3.4 0 0 0 4.8 4.8l5.2-5.2" />
    </svg>
  )
}
function IconPlus() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M10 4.5v11M4.5 10h11" />
    </svg>
  )
}
function IconSend() {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <path d="M3.5 10 16.5 3.5 12 16.5l-2.2-4.3L3.5 10z" />
    </svg>
  )
}
