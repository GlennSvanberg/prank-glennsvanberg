import { useEffect, useRef, useState } from 'react'

import { chatRemoteActions } from '../../remote/catalog'
import { RemoteEffects } from '../../remote/effects'
import { RemoteExtras } from '../../remote/RemoteExtras'
import { RemoteOffer } from '../../remote/RemoteOffer'
import { subscribeCommands } from '../../remote/bus'
import { useRemoteHost } from '../../remote/useRemote'
import { playNotify } from '../audio'
import { PrankChrome, SetupFrame, usePrankSession } from '../session'
import { loadChatScripts } from './loadScripts'
import { pickReply } from './replies'
import type { ChatLine } from './types'

type Bubble = { id: number; from: 'them' | 'me'; text: string; time: string }

const scripts = loadChatScripts()

function clock(date = new Date()) {
  return date.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })
}

export function ChatPrank() {
  const session = usePrankSession()
  const remote = useRemoteHost({
    prank: 'chatt',
    name: 'Chatt',
    actions: chatRemoteActions,
    onExit: session.exit,
  })
  const first = scripts[0]
  const [scriptId, setScriptId] = useState(first.id)
  const [sender, setSender] = useState(first.sender)
  const [title, setTitle] = useState(first.title ?? 'Tillgänglig')
  const [draft, setDraft] = useState(first.lines.map((line) => line.text).join('\n'))

  const lines: ChatLine[] = draft
    .split('\n')
    .map((text) => text.trim())
    .filter(Boolean)
    .map((text) => ({ text }))

  return (
    <>
      <RemoteEffects live={session.phase === 'live'} />
      {session.phase === 'setup' ? (
        <SetupFrame
          kicker="Chatt"
          title="Ett fönster som bara pratar"
          lede="Ett ensamt chattfönster. Första rörelsen efter Start sätter igång meddelandena."
          canStart={lines.length > 0 && sender.trim().length > 0}
          disabledReason="Skriv ett namn och minst en rad."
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
          <div className="flex flex-wrap gap-2">
            {scripts.map((script) => (
              <button
                key={script.id}
                type="button"
                className={`rounded-full px-3 py-1 text-sm ${scriptId === script.id ? 'bg-amber text-ink' : 'bg-ink'}`}
                onClick={() => {
                  setScriptId(script.id)
                  setSender(script.sender)
                  setTitle(script.title ?? 'Tillgänglig')
                  setDraft(script.lines.map((line) => line.text).join('\n'))
                }}
              >
                {script.sender}
              </button>
            ))}
          </div>
          <label className="grid gap-2 text-sm">
            Manus, en rad per meddelande
            <textarea
              value={draft}
              rows={8}
              className="rounded-xl border border-line bg-ink px-3 py-2"
              onChange={(event) => {
                setScriptId('egen')
                setDraft(event.target.value)
              }}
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
        <ChatStage sender={sender} title={title} lines={lines} />
      )}
      <PrankChrome fullscreen={session.fullscreen} onExit={session.exit} onRefull={session.enterFullscreen} />
    </>
  )
}

function ChatStage(props: { sender: string; title: string; lines: ChatLine[] }) {
  const [messages, setMessages] = useState<Bubble[]>([])
  const [typing, setTyping] = useState(false)
  const [armed, setArmed] = useState(true)
  const [reply, setReply] = useState('')
  const index = useRef(0)
  const timer = useRef(0)
  const lastReply = useRef<string | null>(null)
  const forced = useRef(false)
  const scroller = useRef<HTMLDivElement | null>(null)

  function push(text: string, from: 'them' | 'me') {
    setMessages((current) => [...current, { id: Date.now() + current.length, from, text, time: clock() }])
    if (from === 'them') playNotify()
  }

  function clearTimer() {
    window.clearTimeout(timer.current)
  }

  function schedule(delay?: number) {
    clearTimer()
    if (index.current >= props.lines.length) return
    const line = props.lines[index.current]
    const wait = delay ?? line.delayMs ?? 4000 + Math.random() * 6000
    timer.current = window.setTimeout(() => {
      if (forced.current) return
      setTyping(true)
      const typeFor = 2000 + Math.random() * 3000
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
      setArmed(false)
      schedule()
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
        setArmed(false)
        if (index.current >= props.lines.length) return
        const next = props.lines[index.current]
        index.current += 1
        push(next.text, 'them')
        schedule()
      } else if (command.id === 'custom' && command.text) {
        setArmed(false)
        push(command.text, 'them')
      } else if (command.id === 'typing') {
        forced.current = Boolean(command.value)
        setTyping(Boolean(command.value))
      }
    })
  }, [props.lines])

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight })
  }, [messages, typing])

  const initial = props.sender.trim().charAt(0).toUpperCase() || '?'

  return (
    <main className="teams-chat grid min-h-screen place-items-center p-4" data-testid="chat-stage">
      <section className="flex h-[min(720px,100vh)] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-[var(--t-line)] shadow-2xl">
        <header className="flex items-center gap-3 bg-[var(--t-header)] px-4 py-3">
          <div className="relative grid h-10 w-10 place-items-center rounded-full bg-[#5b5fc7] text-sm font-semibold text-white">
            {initial}
            <span className="absolute right-0 bottom-0 h-3 w-3 rounded-full border-2 border-[var(--t-header)] bg-[#6bb700]" />
          </div>
          <div>
            <p className="font-semibold">{props.sender}</p>
            <p className="text-xs text-[var(--t-muted)]">{typing ? 'skriver…' : props.title}</p>
          </div>
        </header>
        <div ref={scroller} className="flex flex-1 flex-col gap-3 overflow-y-auto px-4 py-4">
          {armed ? <p className="text-sm text-[var(--t-muted)]">Väntar.</p> : null}
          {messages.map((message) => (
            <div key={message.id} className={message.from === 'me' ? 'self-end' : 'self-start'}>
              <p
                className="max-w-xs rounded-lg px-3 py-2 text-sm"
                style={{ background: message.from === 'me' ? 'var(--t-out)' : 'var(--t-in)' }}
              >
                {message.text}
              </p>
              <p className="mt-1 text-[11px] text-[var(--t-muted)]">{message.time}</p>
            </div>
          ))}
          {typing ? (
            <p className="text-sm text-[var(--t-muted)]">
              <span className="typing-dot">●</span> skriver…
            </p>
          ) : null}
        </div>
        <form
          className="flex gap-2 border-t border-[var(--t-line)] bg-[var(--t-compose)] p-3"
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
              }, 1800)
            }, 2500)
          }}
        >
          <input
            value={reply}
            placeholder="Skriv ett meddelande"
            className="flex-1 bg-transparent text-sm outline-none"
            onChange={(event) => setReply(event.target.value)}
          />
          <button type="submit" className="text-sm font-semibold text-[#5b5fc7]">
            Skicka
          </button>
        </form>
      </section>
    </main>
  )
}
