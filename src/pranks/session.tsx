import { useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'

import { unlockAudio } from './audio'

export const SECRET_EXIT_LABEL = 'Ctrl + Shift + Backspace'

type WakeSentinel = { release: () => Promise<void> }

export type PrankPhase = 'setup' | 'countdown' | 'live'

function requestWakeLock(): Promise<WakeSentinel | null> {
  if (!('wakeLock' in navigator)) return Promise.resolve(null)
  return navigator.wakeLock
    .request('screen')
    .then((lock) => lock)
    .catch(() => null)
}

/**
 * Fullscreen, audio unlock, and the wake lock are all kicked off
 * synchronously so the browser still treats them as part of the click.
 */
export function armPrankEnvironment(
  lockRef: RefObject<WakeSentinel | null>,
): void {
  if (!document.fullscreenElement) {
    void document.documentElement.requestFullscreen().catch(() => undefined)
  }
  void unlockAudio()
  void requestWakeLock().then((lock) => {
    lockRef.current = lock
  })
}

export function usePrankSession(defaultDelay = 10) {
  const navigate = useNavigate()
  const [phase, setPhase] = useState<PrankPhase>('setup')
  const [delay, setDelay] = useState(defaultDelay)
  const [secondsLeft, setSecondsLeft] = useState(defaultDelay)
  const [fullscreen, setFullscreen] = useState(false)
  const lockRef = useRef<WakeSentinel | null>(null)

  const exit = useCallback(() => {
    const release = lockRef.current?.release() ?? Promise.resolve()
    lockRef.current = null
    void release.catch(() => undefined)
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined)
    }
    document.body.classList.remove('prank-live')
    void navigate({ to: '/' })
  }, [navigate])

  const enterFullscreen = useCallback(() => {
    if (document.fullscreenElement) return
    void document.documentElement.requestFullscreen().catch(() => undefined)
  }, [])

  const start = useCallback(() => {
    armPrankEnvironment(lockRef)
    if (delay <= 0) {
      setPhase('live')
      return
    }
    setSecondsLeft(delay)
    setPhase('countdown')
  }, [delay])

  useEffect(() => {
    const onChange = () => setFullscreen(Boolean(document.fullscreenElement))
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.ctrlKey && event.shiftKey && event.key === 'Backspace') {
        event.preventDefault()
        exit()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [exit])

  useEffect(() => {
    if (phase === 'setup') return
    document.body.classList.add('prank-live')
    return () => document.body.classList.remove('prank-live')
  }, [phase])

  useEffect(() => {
    if (phase !== 'countdown') return
    if (secondsLeft <= 0) {
      setPhase('live')
      return
    }
    const timer = window.setTimeout(() => {
      setSecondsLeft((value) => value - 1)
    }, 1000)
    return () => window.clearTimeout(timer)
  }, [phase, secondsLeft])

  useEffect(() => {
    if (phase !== 'live') return
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return
      void requestWakeLock().then((lock) => {
        lockRef.current = lock
      })
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [phase])

  return {
    phase,
    delay,
    setDelay,
    secondsLeft,
    fullscreen,
    start,
    exit,
    enterFullscreen,
  }
}

export function SetupFrame({
  kicker,
  title,
  lede,
  delay,
  onDelayChange,
  canStart,
  disabledReason,
  onStart,
  children,
}: {
  kicker: string
  title: string
  lede: string
  delay: number
  onDelayChange: (value: number) => void
  canStart: boolean
  disabledReason?: string
  onStart: () => void
  children: ReactNode
}) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-3xl flex-col px-5 py-8 sm:px-8">
      <a href="/" className="text-sm text-muted hover:text-paper">
        ← Alla prank
      </a>
      <p className="mt-8 text-xs font-semibold tracking-[0.22em] text-amber uppercase">
        {kicker}
      </p>
      <h1 className="mt-3 text-4xl font-semibold tracking-tight sm:text-5xl">
        {title}
      </h1>
      <p className="mt-4 max-w-2xl text-lg leading-relaxed text-muted">
        {lede}
      </p>

      <div className="mt-8 flex flex-col gap-6 rounded-3xl border border-line bg-ink-2 p-5 sm:p-7">
        {children}

        <label className="block">
          <span className="text-sm font-medium">
            Vänta innan pranket armeras: {delay} s
          </span>
          <input
            className="mt-3 w-full accent-amber"
            type="range"
            min={0}
            max={60}
            step={1}
            value={delay}
            onChange={(event) => onDelayChange(Number(event.target.value))}
          />
          <span className="mt-2 block text-sm text-muted">
            {delay === 0
              ? 'Armeras direkt. Fullskärm slås på med en gång.'
              : `Du har ${delay} sekunder på dig att gå därifrån. Skärmen fylls redan, men inget händer förrän tiden är ute.`}
          </span>
        </label>

        <div className="rounded-2xl bg-black/30 px-4 py-3 text-sm leading-relaxed text-muted">
          <p>
            Hemlig utgång, om du behöver avbryta:{' '}
            <span className="text-paper">{SECRET_EXIT_LABEL}</span>. Esc lämnar
            bara fullskärm. Pranket ligger kvar, och nästa klick kan ta tillbaka
            fullskärmen. En diskret Avsluta-knapp syns när fullskärm är av.
          </p>
          <p className="mt-2">
            Ingenting lämnar den här datorn. Ingen inloggning, ingen
            uppladdning, ingen spårning.
          </p>
        </div>

        <button
          type="button"
          data-testid="start-prank"
          disabled={!canStart}
          onClick={() => {
            if (!canStart) return
            onStart()
          }}
          className="rounded-2xl bg-amber px-6 py-4 text-lg font-semibold text-ink transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-40"
        >
          Starta
        </button>
        {!canStart && disabledReason ? (
          <p className="-mt-3 text-sm text-coral">{disabledReason}</p>
        ) : null}
      </div>
    </main>
  )
}

export function PrankChrome({
  phase,
  secondsLeft,
  fullscreen,
  onExit,
  onRefull,
}: {
  phase: PrankPhase
  secondsLeft: number
  fullscreen: boolean
  onExit: () => void
  onRefull: () => void
}) {
  return (
    <>
      {phase === 'countdown' ? (
        <div className="pointer-events-none fixed top-4 left-4 z-50 rounded-full bg-black/70 px-4 py-2 text-sm text-white shadow-lg">
          Gå härifrån · aktiveras om {secondsLeft}s
        </div>
      ) : null}
      {phase === 'live' && !fullscreen ? (
        <div className="fixed inset-x-0 bottom-3 z-50 flex justify-center px-3">
          <div className="flex items-center gap-3 rounded-full bg-black/55 px-3 py-1.5 text-xs text-white/90 backdrop-blur-sm">
            <button
              type="button"
              onClick={onRefull}
              className="rounded-full px-2 py-1 hover:bg-white/10"
            >
              Klicka för fullskärm
            </button>
            <button
              type="button"
              data-testid="exit-prank"
              onClick={onExit}
              className="rounded-full px-2 py-1 hover:bg-white/10"
            >
              Avsluta prank
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}

export function PrankReveal({
  onHome,
  onAgain,
}: {
  onHome: () => void
  onAgain?: () => void
}) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-16 z-40 flex justify-center px-4">
      <div className="rise-in pointer-events-auto w-full max-w-md rounded-2xl bg-white px-5 py-4 text-zinc-900 shadow-2xl">
        <p className="text-lg font-semibold">Du har blivit prankad 😄</p>
        <p className="mt-1 text-sm text-zinc-600">
          Inget gick sönder. Det här var bara en lokal sida i webbläsaren.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            data-testid="reveal-home"
            onClick={onHome}
            className="rounded-full bg-zinc-900 px-4 py-2 text-sm font-medium text-white"
          >
            Tillbaka
          </button>
          {onAgain ? (
            <button
              type="button"
              onClick={onAgain}
              className="rounded-full bg-zinc-200 px-4 py-2 text-sm font-medium text-zinc-900"
            >
              En gång till
            </button>
          ) : null}
        </div>
      </div>
    </div>
  )
}
