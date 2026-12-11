import { useNavigate } from '@tanstack/react-router'
import { useCallback, useEffect, useRef, useState } from 'react'
import type { ReactNode, RefObject } from 'react'

import type { useMultiScreen } from './multiScreen'
import { screenSummary } from './multiScreen'
import { unlockAudio } from './audio'

export const SECRET_EXIT_LABEL = 'Ctrl + Shift + Backspace'

type WakeSentinel = { release: () => Promise<void> }

export type PrankPhase = 'setup' | 'place' | 'live'

function requestWakeLock(): Promise<WakeSentinel | null> {
  if (!('wakeLock' in navigator)) return Promise.resolve(null)
  return navigator.wakeLock
    .request('screen')
    .then((lock) => lock)
    .catch(() => null)
}

/** Audio and the wake lock start inside the arming click. Fullscreen is optional. */
export function armPrankEnvironment(
  lockRef: RefObject<WakeSentinel | null>,
  options?: { fullscreen?: boolean },
): void {
  if (options?.fullscreen !== false && !document.fullscreenElement) {
    void document.documentElement.requestFullscreen().catch(() => undefined)
  }
  void unlockAudio()
  void requestWakeLock().then((lock) => {
    lockRef.current = lock
  })
}

export function usePrankSession(options?: { beforeExit?: () => void }) {
  const navigate = useNavigate()
  const [phase, setPhase] = useState<PrankPhase>('setup')
  const [fullscreen, setFullscreen] = useState(false)
  const lockRef = useRef<WakeSentinel | null>(null)
  const beforeExitRef = useRef(options?.beforeExit)
  beforeExitRef.current = options?.beforeExit

  const exit = useCallback(() => {
    beforeExitRef.current?.()
    const release = lockRef.current?.release() ?? Promise.resolve()
    lockRef.current = null
    void release.catch(() => undefined)
    if (document.fullscreenElement) {
      void document.exitFullscreen().catch(() => undefined)
    }
    document.body.classList.remove('prank-live')
    const secondary =
      new URLSearchParams(window.location.search).get('display') === 'secondary'
    if (secondary) {
      window.close()
      return
    }
    void navigate({ to: '/' })
  }, [navigate])

  const enterFullscreen = useCallback(() => {
    if (document.fullscreenElement) return
    void document.documentElement.requestFullscreen().catch(() => undefined)
  }, [])

  const present = useCallback(() => {
    setPhase('place')
  }, [])

  const start = useCallback((settings?: { fullscreen?: boolean }) => {
    armPrankEnvironment(lockRef, settings)
    setPhase('live')
  }, [])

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

  return { phase, fullscreen, present, start, exit, enterFullscreen }
}

export function SetupFrame({
  title,
  canStart,
  disabledReason,
  onStart,
  onReset,
  aside,
  startLabel = 'Starta',
  children,
}: {
  title: string
  canStart: boolean
  disabledReason?: string
  onStart: () => void
  onReset: () => void
  aside?: ReactNode
  startLabel?: string
  children: ReactNode
}) {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-6xl flex-col px-5 py-8 sm:px-10">
      <a href="/" className="text-sm text-muted hover:text-paper">
        ← Alla prank
      </a>
      <h1 className="mt-8 text-4xl font-semibold tracking-tight sm:text-5xl">
        {title}
      </h1>
      <div
        className={`mt-8 grid flex-1 items-start gap-8 ${children ? 'lg:grid-cols-12' : ''}`}
      >
        {children ? (
          <div className="grid content-start gap-5 lg:col-span-7">
            {children}
          </div>
        ) : null}
        <aside
          className={`grid content-start gap-4 self-start rounded-3xl border border-line bg-ink-2 p-5 sm:p-6 lg:sticky lg:top-8 ${children ? 'lg:col-span-5' : 'w-full max-w-lg'}`}
        >
          {aside}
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
            {startLabel}
          </button>
          <button
            type="button"
            data-testid="reset-setup"
            onClick={onReset}
            className="rounded-2xl border border-line px-6 py-3 text-sm font-medium text-paper hover:border-paper/40"
          >
            Återställ
          </button>
          {!canStart && disabledReason ? (
            <p className="text-sm text-coral">{disabledReason}</p>
          ) : null}
        </aside>
      </div>
      <p className="pt-10 text-center text-[11px] tracking-wide text-muted/70">
        {SECRET_EXIT_LABEL}
      </p>
    </main>
  )
}

export function PrankChrome({
  fullscreen,
  onExit,
  onRefull,
  onReset,
  onPip,
  showRefull = true,
}: {
  fullscreen: boolean
  onExit: () => void
  onRefull: () => void
  onReset?: () => void
  onPip?: () => void
  showRefull?: boolean
}) {
  if (fullscreen) return null
  return (
    <div className="fixed inset-x-0 bottom-3 z-50 flex justify-center px-3">
      <div className="flex flex-wrap items-center justify-center gap-2 rounded-full bg-black/55 px-3 py-1.5 text-xs text-white/90 backdrop-blur-sm">
        {showRefull ? (
          <button
            type="button"
            onClick={onRefull}
            className="rounded-full px-2 py-1 hover:bg-white/10"
          >
            Klicka för fullskärm
          </button>
        ) : null}
        {onPip ? (
          <button
            type="button"
            data-testid="open-pip"
            onClick={onPip}
            className="rounded-full px-2 py-1 hover:bg-white/10"
          >
            Öppna flytande fönster
          </button>
        ) : null}
        {onReset ? (
          <button
            type="button"
            data-testid="reset-live"
            onClick={onReset}
            className="rounded-full px-2 py-1 hover:bg-white/10"
          >
            Återställ
          </button>
        ) : null}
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

export function ScreenSetup({
  screens,
  path,
  extra,
}: {
  screens: ReturnType<typeof useMultiScreen>
  path: string
  extra: Record<string, string>
}) {
  if (screens.role !== 'primary') return null
  return (
    <div className="rounded-2xl border border-line px-4 py-3 text-sm">
      <p data-testid="screen-count">
        {screenSummary({
          supported: screens.supported,
          detected: screens.detected,
          extended: screens.extended,
        })}
      </p>
      <button
        type="button"
        data-testid="open-screen-2"
        onClick={() => screens.openFallback(path, extra)}
        className="mt-3 rounded-full bg-paper px-4 py-2 text-sm font-medium text-ink"
      >
        Öppna på skärm 2
      </button>
    </div>
  )
}
