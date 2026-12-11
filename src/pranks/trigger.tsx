import { useEffect, useRef, useState } from 'react'

import { subscribeCommands } from '../remote/bus'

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
  if (trigger === 'unlock' || trigger === 'return' || trigger === 'remote')
    return { mode: 'remote' }
  return { mode: 'now' }
}

function startFallback(minutes: number, release: () => void) {
  let quietSince = performance.now()
  let armed = false
  const mark = () => {
    if (armed) {
      release()
      return
    }
    quietSince = performance.now()
  }
  const timer = window.setInterval(() => {
    if (!armed && performance.now() - quietSince >= minutes * 60_000)
      armed = true
  }, 1000)
  window.addEventListener('pointermove', mark)
  window.addEventListener('keydown', mark)
  return () => {
    window.clearInterval(timer)
    window.removeEventListener('pointermove', mark)
    window.removeEventListener('keydown', mark)
  }
}

function watchRelease(watch: TriggerWatch, release: () => void) {
  if (watch.mode === 'now') return () => undefined
  let stop: () => void = () => undefined
  const unlisten = subscribeCommands((command) => {
    if (command.id === 'fire' || command.id === 'scare') release()
  })
  if (watch.mode === 'remote') return () => unlisten()
  let cancelled = false
  void watch.detector.then((detector) => {
    if (cancelled) return
    if (!detector) {
      stop = startFallback(watch.minutes, release)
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
    stop = () => {
      detector.removeEventListener('change', onChange)
      window.clearTimeout(timer)
    }
  })
  return () => {
    cancelled = true
    stop()
    unlisten()
  }
}

export function useHolding(watch: TriggerWatch, screens: Channel) {
  const watchRef = useRef(watch)
  watchRef.current = watch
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
    const stopWatch = watchRelease(current, release)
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
}: {
  value: TriggerChoice
  onChange: (next: TriggerChoice) => void
}) {
  const [permission, setPermission] = useState<
    'prompt' | 'granted' | 'denied' | 'missing'
  >('prompt')

  useEffect(() => {
    if (!idleCtor()) {
      setPermission('missing')
      return
    }
    navigator.permissions
      .query({ name: 'idle-detection' as PermissionName })
      .then((status) => {
        if (status.state === 'granted') setPermission('granted')
        else if (status.state === 'denied') setPermission('denied')
        else setPermission('prompt')
      })
      .catch(() => setPermission('prompt'))
  }, [])

  const options: { id: TriggerMode; label: string }[] = [
    { id: 'now', label: 'Direkt' },
    { id: 'unlock', label: 'När han låser upp datorn' },
    { id: 'return', label: 'När han kommer tillbaka' },
    { id: 'remote', label: 'Från fjärrkontrollen' },
  ]

  let status = 'IdleDetector finns. Start frågar om lov.'
  if (permission === 'missing')
    status = 'IdleDetector saknas. Reserven används.'
  if (permission === 'granted') status = 'IdleDetector är tillåten.'
  if (permission === 'denied')
    status = 'Behörigheten är nekad. Reserven används.'

  return (
    <fieldset className="grid gap-3 text-sm">
      <legend className="font-medium">Utlösare</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((option) => (
          <button
            key={option.id}
            type="button"
            className={`rounded-full px-3 py-1 ${value.mode === option.id ? 'bg-amber text-ink' : 'bg-ink'}`}
            onClick={() => onChange({ ...value, mode: option.id })}
          >
            {option.label}
          </button>
        ))}
      </div>
      <p data-testid="idle-status">{status}</p>
      {value.mode === 'unlock' ? (
        <p>
          Starta, tryck Win+L, gå. Sidan ligger i fullskärm och väntar. Två
          sekunder efter upplåsningen börjar effekten.
        </p>
      ) : null}
      {value.mode === 'return' ? (
        <label className="grid gap-2">
          Tröskel, minuter
          <input
            type="range"
            min={1}
            max={10}
            value={value.idleMinutes}
            onChange={(event) =>
              onChange({ ...value, idleMinutes: Number(event.target.value) })
            }
          />
          <span>{value.idleMinutes} min</span>
        </label>
      ) : null}
      {value.mode === 'return' &&
      permission !== 'granted' &&
      permission !== 'prompt' ? (
        <p>
          Reserv: ingen mus eller tangent på sidan i {value.idleMinutes}{' '}
          minuter, sedan första rörelsen.
        </p>
      ) : null}
      {value.mode === 'remote' ? (
        <p>Inget händer förrän du trycker på telefonen.</p>
      ) : null}
    </fieldset>
  )
}
