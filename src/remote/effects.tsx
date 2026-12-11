import { useEffect, useRef, useState } from 'react'

import { subscribeCommands } from './bus'
import { nudgePip, resizePip, setPipSkin } from './pip'
import { getPresence, setPresence } from './presence'
import {
  keepAudioAlive,
  playBuzz,
  playKeyClick,
  playSound,
  speakSwedish,
} from './sounds'
import type { CommandMessage } from './types'

export function RemoteEffects({ live }: { live: boolean }) {
  const [cursor, setCursor] = useState<{
    x: number
    y: number
    click: number
  } | null>(null)
  const [note, setNote] = useState('')
  const [toast, setToast] = useState('')
  const [pixel, setPixel] = useState(0)
  const [battery, setBattery] = useState<'off' | 'toast' | 'count' | 'black'>(
    'off',
  )
  const [seconds, setSeconds] = useState(60)
  const [call, setCall] = useState<string | null>(null)
  const [answered, setAnswered] = useState(false)
  const [flyOn, setFlyOn] = useState(false)
  const fly = useRef({ x: 30, y: 40, vx: 0, vy: 0 })
  const flyEl = useRef<HTMLDivElement | null>(null)
  const visual = useRef({
    tilt: 0,
    upside: 0,
    dim: 0,
    invert: false,
    shake: false,
  })
  const typed = useRef('')
  const typeTimer = useRef(0)

  useEffect(() => {
    const sync = () => {
      setPresence({
        mode: document.hidden ? 'background' : 'foreground',
        pip: getPresence().pip,
      })
    }
    document.addEventListener('visibilitychange', sync)
    sync()
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  useEffect(() => {
    if (!live) return
    keepAudioAlive()
  }, [live])

  useEffect(() => {
    const apply = () => {
      const v = visual.current
      const root = document.documentElement
      const jitter = v.shake ? (Math.random() - 0.5) * 10 : 0
      root.style.transform = `rotate(${v.tilt + v.upside}deg) translate(${jitter}px, ${jitter / 2}px)`
      root.style.transformOrigin = 'center center'
      root.style.filter = `${v.invert ? 'invert(1) ' : ''}brightness(${Math.max(0.15, 1 - v.dim)})`
    }
    let frame = 0
    const loop = () => {
      if (visual.current.shake) apply()
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    const stop = subscribeCommands((command) => handle(command, apply))
    return () => {
      cancelAnimationFrame(frame)
      stop()
      window.clearInterval(typeTimer.current)
    }
  }, [])

  function handle(command: CommandMessage, apply: () => void) {
    if (command.id === 'reset') {
      setCursor(null)
      typed.current = ''
      setNote('')
      window.clearInterval(typeTimer.current)
      typeTimer.current = 0
      setToast('')
      setPixel(0)
      setBattery('off')
      setSeconds(60)
      setCall(null)
      setAnswered(false)
      setFlyOn(false)
      fly.current = { x: 30, y: 40, vx: 0, vy: 0 }
      visual.current = {
        tilt: 0,
        upside: 0,
        dim: 0,
        invert: false,
        shake: false,
      }
      apply()
      setPipSkin('idle')
      return
    }
    if (command.id.startsWith('sound:')) {
      playSound(command.id.slice(6))
      return
    }
    if (command.id === 'say' && command.text) {
      speakSwedish(command.text)
      return
    }
    if (command.id === 'notify') {
      if (
        typeof Notification !== 'undefined' &&
        Notification.permission === 'granted'
      ) {
        new Notification(command.title || 'Microsoft Teams', {
          body: command.text || 'Har du en minut?',
        })
      }
      return
    }
    if (command.id === 'cursor') {
      setCursor({
        x: command.x ?? 0.5,
        y: command.y ?? 0.5,
        click: command.click ? Date.now() : 0,
      })
      return
    }
    if (command.id === 'typist') {
      openTypist(command.text || '')
      return
    }
    if (command.id === 'fly') {
      setFlyOn(true)
      fly.current.vx = (command.x ?? 0) * 0.6
      fly.current.vy = (command.y ?? 0) * 0.6
      return
    }
    if (command.id === 'tilt') {
      visual.current.tilt += 1
      apply()
      return
    }
    if (command.id === 'pixel') {
      setPixel((size) => (size === 0 ? 3 : Math.min(140, size * 2)))
      return
    }
    if (command.id === 'dim') {
      visual.current.dim = Math.min(0.85, visual.current.dim + 0.12)
      apply()
      return
    }
    if (command.id === 'shake') {
      visual.current.shake = true
      window.setTimeout(() => {
        visual.current.shake = false
        apply()
      }, 2500)
      return
    }
    if (command.id === 'invert') {
      visual.current.invert = !visual.current.invert
      apply()
      return
    }
    if (command.id === 'upside') {
      const from = visual.current.upside
      const started = performance.now()
      const step = (now: number) => {
        const t = Math.min(1, (now - started) / 5000)
        visual.current.upside = from + (180 - (from % 360)) * t
        apply()
        if (t < 1) requestAnimationFrame(step)
      }
      requestAnimationFrame(step)
      return
    }
    if (command.id === 'battery') {
      setBattery('toast')
      window.setTimeout(() => {
        setSeconds(60)
        setBattery('count')
      }, 2200)
      return
    }
    if (command.id === 'call') {
      setAnswered(false)
      setCall(command.text || 'Chefen')
      playSound('teams')
      return
    }
    if (command.id === 'fake-toast') {
      setToast(command.text || 'Nytt meddelande')
      window.setTimeout(() => setToast(''), 4000)
      return
    }
    if (command.id.startsWith('pip:')) {
      const skin = command.id.slice(4)
      if (skin === 'grow') resizePip(true)
      else if (skin === 'shrink') resizePip(false)
      else if (skin === 'left') nudgePip(-40, 0)
      else if (skin === 'right') nudgePip(40, 0)
      else if (skin === 'up') nudgePip(0, -40)
      else if (skin === 'down') nudgePip(0, 40)
      else setPipSkin(skin, command.text)
    }
  }

  function openTypist(text: string) {
    typed.current = ''
    setNote('')
    window.clearInterval(typeTimer.current)
    let index = 0
    typeTimer.current = window.setInterval(() => {
      index += 1
      typed.current = text.slice(0, index)
      setNote(typed.current)
      playKeyClick()
      if (index >= text.length) window.clearInterval(typeTimer.current)
    }, 70)
  }

  useEffect(() => {
    if (battery !== 'count') return
    const timer = window.setInterval(() => {
      setSeconds((value) => {
        if (value <= 1) {
          setBattery('black')
          return 0
        }
        return value - 1
      })
    }, 1000)
    return () => window.clearInterval(timer)
  }, [battery])

  useEffect(() => {
    if (!flyOn) return
    let frame = 0
    const loop = () => {
      const node = fly.current
      node.x = Math.min(96, Math.max(2, node.x + node.vx))
      node.y = Math.min(96, Math.max(2, node.y + node.vy))
      const el = flyEl.current
      if (el) {
        el.style.left = `${node.x}%`
        el.style.top = `${node.y}%`
      }
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    const onMove = (event: PointerEvent) => {
      const dx = (event.clientX / window.innerWidth) * 100 - fly.current.x
      const dy = (event.clientY / window.innerHeight) * 100 - fly.current.y
      if (dx * dx + dy * dy < 80) {
        playBuzz()
        fly.current.vx = dx > 0 ? -1.4 : 1.4
        fly.current.vy = dy > 0 ? -1.1 : 1.1
      }
    }
    window.addEventListener('pointermove', onMove)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener('pointermove', onMove)
    }
  }, [flyOn])

  return (
    <>
      {cursor ? (
        <div
          className="pointer-events-none fixed z-[70]"
          style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }}
        >
          <svg width="18" height="24" viewBox="0 0 18 24" aria-hidden="true">
            <path
              d="M1 1 L1 18 L5.5 14.2 L8.2 21 L11 19.8 L8.2 13 L14 13 Z"
              fill="white"
              stroke="black"
            />
          </svg>
          {cursor.click ? (
            <span
              key={cursor.click}
              className="absolute top-0 left-0 h-6 w-6 animate-ping rounded-full border-2 border-white"
            />
          ) : null}
        </div>
      ) : null}

      {note !== '' || typeTimer.current ? (
        <section className="fixed top-[12%] left-1/2 z-[70] w-[min(640px,92vw)] -translate-x-1/2 overflow-hidden rounded-lg bg-white text-black shadow-2xl">
          <header className="flex items-center gap-2 bg-[#f3f3f3] px-3 py-2 text-sm">
            <span className="h-3 w-3 rounded-full bg-[#e81123]" />
            Anteckningar
          </header>
          <p className="min-h-48 px-4 py-3 font-mono text-lg whitespace-pre-wrap">
            {note}
            <span className="ml-0.5 inline-block h-5 w-px bg-black align-middle" />
          </p>
        </section>
      ) : null}

      {flyOn ? (
        <div
          ref={flyEl}
          className="pointer-events-none fixed z-[65] text-4xl"
          style={{ left: '30%', top: '40%' }}
        >
          <span className="inline-block animate-bounce">🪰</span>
        </div>
      ) : null}

      {pixel > 0 ? (
        <div
          className="pointer-events-none fixed z-[66] bg-black"
          style={{ left: '63%', top: '41%', width: pixel, height: pixel }}
        />
      ) : null}

      {toast ? (
        <div className="fixed right-6 bottom-6 z-[80] flex w-80 gap-3 rounded-lg border border-white/10 bg-[#1f1f1f] p-3 text-white shadow-2xl">
          <div className="h-8 w-8 shrink-0 rounded bg-[#0078d4]" />
          <div>
            <p className="text-xs text-white/60">Meddelande</p>
            <p className="text-sm">{toast}</p>
          </div>
        </div>
      ) : null}

      {battery === 'toast' ? (
        <div className="fixed right-6 bottom-6 z-[81] w-80 rounded-lg bg-[#1f1f1f] p-3 text-white shadow-2xl">
          <p className="text-sm font-semibold">10 % kvar</p>
          <p className="text-xs text-white/70">Anslut strömkabeln.</p>
        </div>
      ) : null}

      {battery === 'count' ? (
        <div className="fixed inset-0 z-[82] grid place-items-center bg-black/70 text-white">
          <p className="text-3xl font-semibold">
            Datorn stängs av om {seconds} sekunder
          </p>
        </div>
      ) : null}

      {battery === 'black' ? (
        <div className="fixed inset-0 z-[83] bg-black" />
      ) : null}

      {call ? (
        <div className="fixed top-8 right-8 z-[84] w-80 rounded-2xl bg-[#1f1f1f] p-4 text-white shadow-2xl">
          <p className="text-xs text-white/60">Microsoft Teams</p>
          <p className="mt-2 text-xl font-semibold">{call}</p>
          <p className="text-sm text-white/70">
            {answered ? 'Ansluten' : 'Ringer…'}
          </p>
          {answered ? (
            <iframe
              title="Samtal"
              className="mt-3 aspect-video w-full rounded-lg"
              src="https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1"
              allow="autoplay; encrypted-media"
            />
          ) : (
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                className="flex-1 rounded-full bg-[#5b5fc7] py-2 font-semibold"
                onClick={() => {
                  setAnswered(true)
                  playSound('teams')
                }}
              >
                Svara
              </button>
              <button
                type="button"
                className="flex-1 rounded-full bg-[#c4314b] py-2"
                onClick={() => setCall(null)}
              >
                Avvisa
              </button>
            </div>
          )}
        </div>
      ) : null}
    </>
  )
}
