import { useEffect, useRef, useState } from 'react'

import { subscribeCommands } from '../remote/bus'
import { unlockAudio } from './audio'
import { startFallback, watchActivity, watchUnlock } from './holdWatch'

export type TriggerMode = 'now' | 'unlock' | 'return' | 'remote'

export type TriggerChoice = {
  mode: TriggerMode
  idleMinutes: number
}

export const DEFAULT_TRIGGER: TriggerChoice = { mode: 'now', idleMinutes: 5 }

type IdleDetectorInstance = {
  screenState: 'locked' | 'unlocked'
  userState: 'active' | 'idle'
  start: (options: { threshold: number }) => Promise<void>
  addEventListener: (type: 'change', listener: () => void) => void
  removeEventListener: (type: 'change', listener: () => void) => void
}

type IdleDetectorCtor = {
  new (): IdleDetectorInstance
  requestPermission: () => Promise<'granted' | 'denied'>
}

export type TriggerWatch =
  | { mode: 'now' }
  | { mode: 'remote' }
  | { mode: 'activity' }
  | {
      mode: 'unlock' | 'return'
      detector: Promise<IdleDetectorInstance | null>
      minutes: number
    }

type Channel = {
  post: (packet: { type: string }) => void
  subscribe: (listener: (packet: { type: string }) => void) => () => void
}

function idleCtor(): IdleDetectorCtor | null {
  const ctor = (window as unknown as { IdleDetector?: IdleDetectorCtor })
    .IdleDetector
  return ctor ?? null
}

export function idleSupport(): 'missing' | 'present' {
  return idleCtor() ? 'present' : 'missing'
}

export function beginTrigger(choice: TriggerChoice): TriggerWatch {
  if (choice.mode === 'now') return { mode: 'now' }
  if (choice.mode === 'remote') return { mode: 'remote' }
  const minutes = Math.min(10, Math.max(1, choice.idleMinutes))
  const Ctor = idleCtor()
  if (!Ctor)
    return { mode: choice.mode, detector: Promise.resolve(null), minutes }
  const detector = Ctor.requestPermission()
    .then(async (state) => {
      if (state !== 'granted') return null
      const idle = new Ctor()
      const threshold = choice.mode === 'unlock' ? 60_000 : minutes * 60_000
      await idle.start({ threshold })
      return idle
    })
    .catch(() => null)
  return { mode: choice.mode, detector, minutes }
}

/** Secondary windows wait for the primary's broadcast, except Direkt. */
export function secondaryWatch(trigger: string | null): TriggerWatch {
  if (trigger === 'activity') return { mode: 'activity' }
  if (trigger === 'unlock' || trigger === 'return' || trigger === 'remote')
    return { mode: 'remote' }
  return { mode: 'now' }
}

function watchRelease(
  watch: TriggerWatch,
  release: () => void,
  onRelease?: () => void,
) {
  const onGesture = () => {
    void unlockAudio()
    try {
      onRelease?.()
    } catch {
      /* the picture still runs */
    }
  }
  if (watch.mode === 'now') return () => undefined
  let stop: () => void = () => undefined
  const unlisten = subscribeCommands((command) => {
    if (command.id === 'fire' || command.id === 'scare') release()
  })
  if (watch.mode === 'remote') return () => unlisten()
  if (watch.mode === 'activity') {
    const stopActivity = watchActivity(release, onGesture)
    return () => {
      stopActivity()
      unlisten()
    }
  }
  let cancelled = false
  void watch.detector.then((detector) => {
    if (cancelled) return
    const stopPresence =
      watch.mode === 'unlock'
        ? watchUnlock(release, onGesture)
        : () => undefined
    if (!detector) {
      stop =
        watch.mode === 'unlock'
          ? stopPresence
          : startFallback(watch.minutes, release, onGesture)
      return
    }
    let timer = 0
    const state = {
      locked: watch.mode === 'unlock' && detector.screenState === 'locked',
      idle: watch.mode === 'return' && detector.userState === 'idle',
    }
    const onChange = () => {
      if (watch.mode === 'unlock') {
        if (detector.screenState === 'locked') {
          state.locked = true
          window.clearTimeout(timer)
          return
        }
        if (state.locked) timer = window.setTimeout(release, 2000)
        return
      }
      if (detector.userState === 'idle') {
        state.idle = true
        return
      }
      if (state.idle) release()
    }
    detector.addEventListener('change', onChange)
    const stopDetector = () => {
      detector.removeEventListener('change', onChange)
      window.clearTimeout(timer)
    }
    stop = () => {
      stopDetector()
      stopPresence()
    }
  })
  return () => {
    cancelled = true
    stop()
    unlisten()
  }
}

export function useHolding(
  watch: TriggerWatch,
  screens: Channel,
  onRelease?: () => void,
) {
  const watchRef = useRef(watch)
  watchRef.current = watch
  const releaseGestureRef = useRef(onRelease)
  releaseGestureRef.current = onRelease
  const [holding, setHolding] = useState(watch.mode !== 'now')

  useEffect(() => {
    const current = watchRef.current
    if (current.mode === 'now') return
    let done = false
    const release = () => {
      if (done) return
      done = true
      setHolding(false)
      screens.post({ type: 'go' })
    }
    const stopWatch = watchRelease(current, release, () => {
      releaseGestureRef.current?.()
    })
    const stopChannel = screens.subscribe((packet) => {
      if (packet.type === 'go') release()
    })
    return () => {
      done = true
      stopWatch()
      stopChannel()
    }
  }, [screens, watch.mode])

  return holding
}

export function TriggerFields({
  value,
  onChange,
  returnTimer = true,
}: {
  value: TriggerChoice
  onChange: (next: TriggerChoice) => void
  returnTimer?: boolean
}) {
  const options: { id: TriggerMode; label: string }[] = [
    { id: 'now', label: 'Direkt' },
    { id: 'unlock', label: 'När han låser upp datorn' },
    { id: 'return', label: 'När han kommer tillbaka' },
    { id: 'remote', label: 'Fjärrutlösare' },
  ]

  return (
    <fieldset>
      <legend>Utlösare</legend>
      <div className="segs">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={value.mode === option.id ? 'seg is-on' : 'seg'}
            onClick={() => onChange({ ...value, mode: option.id })}
          >
            {option.label}
          </button>
        ))}
      </div>
      {value.mode === 'return' && returnTimer ? (
        <label className="field">
          Minuter {value.idleMinutes}
          <input
            type="range"
            min={1}
            max={10}
            value={value.idleMinutes}
            onChange={(event) =>
              onChange({ ...value, idleMinutes: Number(event.target.value) })
            }
          />
        </label>
      ) : null}
    </fieldset>
  )
}
