import { useEffect, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'

import { playNotify } from '../audio'
import { PrankChrome, SetupFrame, usePrankSession } from '../session'
import { chatScripts, pickReply } from './scripts'

type Msg = {
  id: string
  from: 'boss' | 'me'
  text: string
  time: string
}

const SEED: Msg[] = [
  { id: 'seed-1', from: 'me', text: 'Ses imorgon.', time: 'igår 16:12' },
  {
    id: 'seed-2',
    from: 'boss',
    text: 'Bra, vi tar det då.',
    time: 'igår 16:14',
  },
]

function initials(name: string) {
  const parts = name.trim().split(/\s+/).slice(0, 2)
  const letters = parts.map((part) => part.charAt(0).toUpperCase()).join('')
  return letters || '?'
}

function avatarColor(name: string) {
  const palette = [
    '#5b5fc7',
    '#c43e1c',
    '#0f7b4c',
    '#8a5a00',
    '#0b6a75',
    '#7a3e8a',
  ]
  let hash = 0
  for (const char of name)
    hash = (hash * 31 + char.charCodeAt(0)) % palette.length
  return palette[hash] ?? palette[0]
}

function clockTime() {
  return new Date().toLocaleTimeString('sv-SE', {
    hour: '2-digit',
    minute: '2-digit',
  })
}

export function ChatPrank() {
  const session = usePrankSession(10)
  const [colleague, setColleague] = useState('')
  const [boss, setBoss] = useState('')
  const [others, setOthers] = useState('')
  const [scriptId, setScriptId] = useState(chatScripts[0].id)
  const [draft, setDraft] = useState(chatScripts[0].lines.join('\n'))

  const lines = draft
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
  const otherNames = others
    .split(/[,\n]/)
    .map((name) => name.trim())
    .filter(Boolean)
  const canStart =
    colleague.trim().length > 0 && boss.trim().length > 0 && lines.length > 0

  return (
    <>
      {session.phase === 'setup' ? (
        <SetupFrame
          kicker="Chatt"
          title="En chatt som bara låtsas"
          lede="Den liknar en vanlig jobchatt i färger och upplägg, med en egen ikon. Det finns ingen inloggning och inget skickas iväg. När kollegan rör musen eller trycker en tangent börjar manuset."
          delay={session.delay}
          onDelayChange={session.setDelay}
          canStart={canStart}
          disabledReason="Fyll i kollegans namn, chefens namn och minst ett meddelande."
          onStart={session.start}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium">Kollegans namn</span>
              <input
                data-testid="colleague-name"
                value={colleague}
                onChange={(event) => setColleague(event.target.value)}
                placeholder="Till exempel Alex"
                className="mt-2 w-full rounded-xl border border-line bg-black/30 px-3 py-2"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium">Chefens namn</span>
              <input
                data-testid="boss-name"
                value={boss}
                onChange={(event) => setBoss(event.target.value)}
                placeholder="Till exempel Sam"
                className="mt-2 w-full rounded-xl border border-line bg-black/30 px-3 py-2"
              />
            </label>
          </div>
          <label className="block text-sm">
            <span className="font-medium">Andra kollegor, valfritt</span>
            <input
              value={others}
              onChange={(event) => setOthers(event.target.value)}
              placeholder="Kim, Noor, Love"
              className="mt-2 w-full rounded-xl border border-line bg-black/30 px-3 py-2"
            />
            <span className="mt-2 block text-muted">
              De syns bara i listan och skriver inget.
            </span>
          </label>
          <div>
            <p className="text-sm font-medium">Manus</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {chatScripts.map((script) => (
                <button
                  key={script.id}
                  type="button"
                  onClick={() => {
                    setScriptId(script.id)
                    setDraft(script.lines.join('\n'))
                  }}
                  className={`rounded-full px-3 py-1.5 text-sm ${
                    scriptId === script.id ? 'bg-amber text-ink' : 'bg-black/30'
                  }`}
                >
                  {script.name}
                </button>
              ))}
            </div>
            <p className="mt-2 text-sm text-muted">
              {chatScripts.find((script) => script.id === scriptId)?.blurb} En
              rad är ett meddelande. Ändra fritt.
            </p>
            <textarea
              data-testid="script-draft"
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={8}
              className="mt-3 w-full rounded-2xl border border-line bg-black/30 px-3 py-2 text-sm leading-relaxed"
            />
          </div>
        </SetupFrame>
      ) : null}

      {session.phase !== 'setup' ? (
        <ChatStage
          colleague={colleague.trim()}
          boss={boss.trim()}
          others={otherNames}
          lines={lines}
          armed={session.phase === 'live'}
          fullscreen={session.fullscreen}
          onRefull={session.enterFullscreen}
        />
      ) : null}

      {session.phase !== 'setup' ? (
        <PrankChrome
          phase={session.phase}
          secondsLeft={session.secondsLeft}
          fullscreen={session.fullscreen}
          onExit={session.exit}
          onRefull={session.enterFullscreen}
        />
      ) : null}
    </>
  )
}

function ChatStage({
  colleague,
  boss,
  others,
  lines,
  armed,
  fullscreen,
  onRefull,
}: {
  colleague: string
  boss: string
  others: string[]
  lines: string[]
  armed: boolean
  fullscreen: boolean
  onRefull: () => void
}) {
  const [messages, setMessages] = useState<Msg[]>(SEED)
  const [typing, setTyping] = useState(false)
  const [text, setText] = useState('')
  const [started, setStarted] = useState(false)
  const scroller = useRef<HTMLDivElement>(null)
  const typingJobs = useRef(0)
  const lastReply = useRef<string | null>(null)
  const linesRef = useRef(lines)
  linesRef.current = lines

  const beginTyping = () => {
    typingJobs.current += 1
    setTyping(true)
  }
  const endTyping = () => {
    typingJobs.current = Math.max(0, typingJobs.current - 1)
    setTyping(typingJobs.current > 0)
  }

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight })
  }, [messages, typing])

  useEffect(() => {
    if (!started) return
    let cancelled = false
    let timer = 0
    const queue = [...linesRef.current]
    const step = () => {
      if (cancelled || queue.length === 0) return
      beginTyping()
      timer = window.setTimeout(
        () => {
          if (cancelled) return
          const next = queue.shift()
          endTyping()
          if (next) {
            setMessages((current) => [
              ...current,
              {
                id: `boss-${current.length}-${Date.now()}`,
                from: 'boss',
                text: next,
                time: clockTime(),
              },
            ])
            playNotify()
          }
          if (queue.length > 0)
            timer = window.setTimeout(step, 700 + Math.random() * 900)
        },
        800 + Math.random() * 1100,
      )
    }
    timer = window.setTimeout(step, 500)
    return () => {
      cancelled = true
      window.clearTimeout(timer)
    }
  }, [started])

  const arm = () => {
    if (!fullscreen) onRefull()
    if (!armed || started) return
    setStarted(true)
  }

  useEffect(() => {
    if (!armed || started) return
    let origin: { x: number; y: number } | null = null
    const onMove = (event: MouseEvent) => {
      if (!origin) {
        origin = { x: event.clientX, y: event.clientY }
        return
      }
      const dx = event.clientX - origin.x
      const dy = event.clientY - origin.y
      if (dx * dx + dy * dy > 64) arm()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.key === 'Backspace') return
      if (
        event.key === 'Escape' ||
        event.key === 'Shift' ||
        event.key === 'Control' ||
        event.key === 'Alt' ||
        event.key === 'Meta'
      ) {
        return
      }
      arm()
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('keydown', onKey)
    window.addEventListener('pointerdown', arm)
    return () => {
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('pointerdown', arm)
    }
  }, [armed, started, fullscreen, onRefull])

  const send = (event: FormEvent) => {
    event.preventDefault()
    const value = text.trim()
    if (!value) return
    setStarted(true)
    setText('')
    setMessages((current) => [
      ...current,
      {
        id: `me-${current.length}-${Date.now()}`,
        from: 'me',
        text: value,
        time: clockTime(),
      },
    ])
    const reply = pickReply(lastReply.current)
    lastReply.current = reply
    beginTyping()
    window.setTimeout(
      () => {
        endTyping()
        setMessages((current) => [
          ...current,
          {
            id: `reply-${current.length}-${Date.now()}`,
            from: 'boss',
            text: reply,
            time: clockTime(),
          },
        ])
        playNotify()
      },
      900 + Math.random() * 1000,
    )
  }

  const people = [
    {
      name: boss,
      preview: messages.filter((m) => m.from === 'boss').at(-1)?.text ?? '',
      active: true,
    },
    ...others.map((name) => ({ name, preview: 'Hej!', active: false })),
  ]

  return (
    <div
      className="fixed inset-0 z-10 flex bg-[#f5f5f5] text-[#242424]"
      style={{ fontFamily: 'Segoe UI, sans-serif', cursor: 'default' }}
      data-testid="chat-app"
    >
      <nav className="flex w-[68px] shrink-0 flex-col items-center gap-2 border-r border-[#e1e1e1] bg-[#f0f0f0] py-3">
        <div
          className="mb-2 flex h-9 w-9 items-center justify-center rounded-lg bg-[#5b5fc7] text-white"
          title="Chatt"
        >
          <ChatMark />
        </div>
        <RailButton label="Chatt" active>
          <ChatMark small />
        </RailButton>
        <RailButton label="Kalender">
          <CalendarMark />
        </RailButton>
        <RailButton label="Samtal">
          <PhoneMark />
        </RailButton>
        <div
          className="mt-auto flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold text-white"
          style={{ background: avatarColor(colleague) }}
        >
          {initials(colleague)}
        </div>
      </nav>

      <aside className="flex w-[300px] shrink-0 flex-col border-r border-[#e1e1e1] bg-white">
        <div className="px-4 pt-4 pb-2">
          <h1 className="text-xl font-semibold">Chatt</h1>
          <input
            placeholder="Sök"
            className="mt-3 w-full rounded-md border border-[#d1d1d1] bg-[#f5f5f5] px-3 py-1.5 text-sm outline-none"
          />
        </div>
        <ul className="min-h-0 flex-1 overflow-y-auto">
          {people.map((person) => (
            <li key={person.name}>
              <div
                className={`flex gap-3 px-4 py-3 ${person.active ? 'bg-[#ebebeb]' : ''}`}
              >
                <div
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold text-white"
                  style={{ background: avatarColor(person.name) }}
                >
                  {initials(person.name)}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <p className="truncate font-semibold">{person.name}</p>
                    {person.active && started ? (
                      <span className="rounded-full bg-[#5b5fc7] px-1.5 text-[10px] font-semibold text-white">
                        ny
                      </span>
                    ) : null}
                  </div>
                  <p className="truncate text-sm text-[#616161]">
                    {person.preview}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </aside>

      <section className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-3 border-b border-[#e1e1e1] bg-white px-5 py-3">
          <div
            className="flex h-10 w-10 items-center justify-center rounded-full text-sm font-semibold text-white"
            style={{ background: avatarColor(boss) }}
          >
            {initials(boss)}
          </div>
          <div>
            <p className="font-semibold">{boss}</p>
            <p className="text-xs text-[#616161]">Tillgänglig</p>
          </div>
        </header>
        <div
          ref={scroller}
          className="min-h-0 flex-1 space-y-3 overflow-y-auto px-6 py-5"
        >
          <p className="text-center text-xs text-[#616161]">Igår</p>
          {messages.map((message) => (
            <div
              key={message.id}
              className={`flex ${message.from === 'me' ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className={`max-w-[70%] rounded-md px-3 py-2 text-sm shadow-sm ${
                  message.from === 'me'
                    ? 'bg-[#e8ebfa]'
                    : 'border border-[#ececec] bg-white'
                }`}
              >
                <p>{message.text}</p>
                <p className="mt-1 text-right text-[11px] text-[#616161]">
                  {message.time}
                </p>
              </div>
            </div>
          ))}
          {typing ? (
            <div className="flex justify-start">
              <div className="flex items-center gap-1 rounded-md border border-[#ececec] bg-white px-3 py-3">
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#616161]" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#616161] [animation-delay:0.15s]" />
                <span className="typing-dot h-1.5 w-1.5 rounded-full bg-[#616161] [animation-delay:0.3s]" />
              </div>
            </div>
          ) : null}
        </div>
        <form
          onSubmit={send}
          className="border-t border-[#e1e1e1] bg-white px-4 py-3"
        >
          <div className="flex items-center gap-2 rounded-md border border-[#d1d1d1] px-3 py-2">
            <input
              data-testid="chat-compose"
              value={text}
              onChange={(event) => setText(event.target.value)}
              placeholder="Skriv ett meddelande"
              className="min-w-0 flex-1 bg-transparent text-sm outline-none"
            />
            <button
              type="submit"
              className="rounded-md bg-[#5b5fc7] px-3 py-1.5 text-sm font-medium text-white"
              aria-label="Skicka"
            >
              Skicka
            </button>
          </div>
        </form>
      </section>
    </div>
  )
}

function RailButton({
  children,
  label,
  active = false,
}: {
  children: ReactNode
  label: string
  active?: boolean
}) {
  return (
    <div
      className={`flex h-11 w-11 flex-col items-center justify-center rounded-md text-[10px] ${
        active ? 'bg-white text-[#5b5fc7]' : 'text-[#616161]'
      }`}
    >
      {children}
      <span className="mt-0.5">{label}</span>
    </div>
  )
}

function ChatMark({ small = false }: { small?: boolean }) {
  const size = small ? 16 : 20
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect
        x="3"
        y="4"
        width="12"
        height="9"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <rect
        x="9"
        y="10"
        width="12"
        height="9"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.8"
        fill="none"
      />
    </svg>
  )
}

function CalendarMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect
        x="4"
        y="5"
        width="16"
        height="15"
        rx="2"
        stroke="currentColor"
        strokeWidth="1.8"
      />
      <path
        d="M8 3.5v4M16 3.5v4M4 10h16"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  )
}

function PhoneMark() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path
        d="M8 4h3l1 4-2 1a12 12 0 0 0 5 5l1-2 4 1v3c0 1-1 2-2 2C10 18 6 14 6 6c0-1 1-2 2-2z"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
    </svg>
  )
}
