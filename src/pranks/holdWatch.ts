const ARM_GRACE_MS = 1800
/** Fullscreen, popups, and the IdleDetector permission UI settle in this window. */
export const UNLOCK_ARM_MS = 2500
const UNLOCK_DELAY_MS = 2000
const RETURN_MOVE_PX = 8
const HIDE_MS = 400
const MODIFIER_KEYS = new Set(['Control', 'Shift', 'Alt', 'Meta'])

type Point = {
  x: number
  y: number
  movementX: number
  movementY: number
  pointerType: string
}

type KeyInfo = {
  key: string
  repeat: boolean
  ctrlKey: boolean
  shiftKey: boolean
}

export type HoldEnv = {
  target?: EventTarget
  document?: EventTarget & { visibilityState: string }
  now?: () => number
  graceMs?: number
  setInterval?: (fn: () => void, ms: number) => number
  clearInterval?: (id: number) => void
  setTimeout?: (fn: () => void, ms: number) => number
  clearTimeout?: (id: number) => void
}

export type ScreenDetector = {
  screenState: 'locked' | 'unlocked'
  addEventListener: (type: 'change', listener: () => void) => void
  removeEventListener: (type: 'change', listener: () => void) => void
}

function readPointer(event: Event): Point | null {
  if (!('clientX' in event) || !('clientY' in event)) return null
  const point = event as Event & {
    clientX: number
    clientY: number
    movementX?: number
    movementY?: number
    pointerType?: string
  }
  if (typeof point.clientX !== 'number' || typeof point.clientY !== 'number')
    return null
  return {
    x: point.clientX,
    y: point.clientY,
    movementX: point.movementX ?? 0,
    movementY: point.movementY ?? 0,
    pointerType: point.pointerType ?? 'mouse',
  }
}

function readKey(event: Event): KeyInfo | null {
  if (!('key' in event) || typeof (event as { key?: unknown }).key !== 'string')
    return null
  const key = event as Event & {
    key: string
    repeat?: boolean
    ctrlKey?: boolean
    shiftKey?: boolean
  }
  return {
    key: key.key,
    repeat: key.repeat === true,
    ctrlKey: key.ctrlKey === true,
    shiftKey: key.shiftKey === true,
  }
}

function isExitChord(key: KeyInfo) {
  return key.ctrlKey && key.shiftKey && key.key === 'Backspace'
}

function movedEnough(point: Point, anchor: { x: number; y: number } | null) {
  if (Math.hypot(point.movementX, point.movementY) >= RETURN_MOVE_PX)
    return true
  if (!anchor) return false
  return Math.hypot(point.x - anchor.x, point.y - anchor.y) >= RETURN_MOVE_PX
}

function browserTarget(): EventTarget {
  return window
}

function trip(onGesture: (() => void) | undefined, release: () => void) {
  try {
    onGesture?.()
  } catch {
    /* audio unlock must not block the scare */
  }
  release()
}

/** Next real input after a short grace: mouse move, key, tap, or scroll. */
export function watchActivity(
  release: () => void,
  onGesture?: () => void,
  target: EventTarget = browserTarget(),
  now: () => number = () => performance.now(),
) {
  const started = now()
  let anchor: { x: number; y: number } | null = null
  let tripped = false

  const finish = () => {
    if (tripped || now() - started < ARM_GRACE_MS) return false
    tripped = true
    detach()
    trip(onGesture, release)
    return true
  }

  const onPointerMove = (event: Event) => {
    const point = readPointer(event)
    if (!point || point.pointerType === 'touch') return
    if (now() - started < ARM_GRACE_MS) {
      anchor = { x: point.x, y: point.y }
      return
    }
    if (!anchor) {
      const jump = Math.hypot(point.movementX, point.movementY)
      anchor = { x: point.x, y: point.y }
      if (jump >= RETURN_MOVE_PX) finish()
      return
    }
    if (Math.hypot(point.x - anchor.x, point.y - anchor.y) < RETURN_MOVE_PX)
      return
    finish()
  }

  const onDown = () => {
    finish()
  }

  const onKey = (event: Event) => {
    const key = readKey(event)
    if (!key || key.repeat || MODIFIER_KEYS.has(key.key) || isExitChord(key))
      return
    finish()
  }

  const onScroll = () => {
    finish()
  }

  const detach = () => {
    target.removeEventListener('pointermove', onPointerMove)
    target.removeEventListener('mousemove', onPointerMove)
    target.removeEventListener('pointerdown', onDown)
    target.removeEventListener('keydown', onKey)
    target.removeEventListener('touchstart', onDown)
    target.removeEventListener('wheel', onScroll)
    target.removeEventListener('scroll', onScroll)
  }

  target.addEventListener('pointermove', onPointerMove)
  target.addEventListener('mousemove', onPointerMove)
  target.addEventListener('pointerdown', onDown)
  target.addEventListener('keydown', onKey)
  target.addEventListener('touchstart', onDown)
  target.addEventListener('wheel', onScroll)
  target.addEventListener('scroll', onScroll)
  return detach
}

function timerPair(env: HoldEnv | undefined) {
  const setIntervalFn =
    env?.setInterval ??
    ((fn: () => void, ms: number) => window.setInterval(fn, ms))
  const clearIntervalFn =
    env?.clearInterval ?? ((id: number) => window.clearInterval(id))
  return { setIntervalFn, clearIntervalFn }
}

/**
 * After `minutes` without input, the next tap, scroll, key, or return
 * to the page releases. Mouse movement still counts.
 */
export function startFallback(
  minutes: number,
  release: () => void,
  onGesture?: () => void,
  env?: HoldEnv,
) {
  const target = env?.target ?? browserTarget()
  const now = env?.now ?? (() => performance.now())
  const doc =
    env?.document ?? (typeof document === 'undefined' ? null : document)
  const { setIntervalFn, clearIntervalFn } = timerPair(env)
  let quietSince = now()
  let armed = false
  let tripped = false
  let hiding = false
  let hiddenAt = 0
  let anchor: { x: number; y: number } | null = null

  const detach = () => {
    clearIntervalFn(timer)
    target.removeEventListener('pointermove', onPointer)
    target.removeEventListener('mousemove', onPointer)
    target.removeEventListener('pointerdown', mark)
    target.removeEventListener('keydown', onKey)
    target.removeEventListener('touchstart', mark)
    target.removeEventListener('touchmove', mark)
    target.removeEventListener('wheel', mark)
    target.removeEventListener('scroll', mark)
    doc?.removeEventListener('visibilitychange', onVisible)
  }

  const mark = () => {
    if (tripped) return
    if (armed) {
      tripped = true
      detach()
      trip(onGesture, release)
      return
    }
    quietSince = now()
  }

  const onPointer = (event: Event) => {
    if (tripped) return
    const point = readPointer(event)
    if (!point || point.pointerType === 'touch') return
    if (!movedEnough(point, anchor)) {
      if (!anchor) anchor = { x: point.x, y: point.y }
      return
    }
    anchor = { x: point.x, y: point.y }
    mark()
  }

  const onKey = (event: Event) => {
    const key = readKey(event)
    if (!key || key.repeat || isExitChord(key)) return
    mark()
  }

  const onVisible = () => {
    if (!doc) return
    if (doc.visibilityState === 'hidden') {
      hiding = true
      hiddenAt = now()
      return
    }
    if (!hiding) return
    const hiddenFor = now() - hiddenAt
    hiding = false
    if (hiddenFor < HIDE_MS) return
    // The phone was locked, so timers were frozen. Coming back is the trigger
    // once the away time covers the idle window. Don't treat it as fresh input.
    if (now() - quietSince >= minutes * 60_000) {
      armed = true
      mark()
    }
  }

  const timer = setIntervalFn(() => {
    if (!armed && now() - quietSince >= minutes * 60_000) armed = true
  }, 1000)

  target.addEventListener('pointermove', onPointer)
  target.addEventListener('mousemove', onPointer)
  target.addEventListener('pointerdown', mark)
  target.addEventListener('keydown', onKey)
  target.addEventListener('touchstart', mark)
  target.addEventListener('touchmove', mark)
  target.addEventListener('wheel', mark)
  target.addEventListener('scroll', mark)
  doc?.addEventListener('visibilitychange', onVisible)
  return detach
}

function browserDocument(): (EventTarget & { visibilityState: string }) | null {
  if (typeof document === 'undefined') return null
  return document
}

/**
 * Phone unlock. IdleDetector is missing or silent on Android Chrome.
 * Locking the phone hides the page; unlocking shows it again.
 * The picture is released on that edge, not after an extra delay.
 * A tap only counts once the screen has already been away, so arming
 * the prank does not scare on its own.
 */
export function watchUnlock(
  release: () => void,
  onGesture?: () => void,
  env?: HoldEnv,
) {
  const target = env?.target ?? browserTarget()
  const now = env?.now ?? (() => performance.now())
  const doc = env?.document ?? browserDocument()
  const started = now()
  const grace = env?.graceMs ?? UNLOCK_ARM_MS
  let away = false
  let awayAt = 0
  let tripped = false

  const detach = () => {
    doc?.removeEventListener('visibilitychange', onVisibility)
    doc?.removeEventListener('freeze', onAway)
    doc?.removeEventListener('resume', onBack)
    target.removeEventListener('pagehide', onAway)
    target.removeEventListener('pageshow', onBack)
    target.removeEventListener('focus', onFocus)
    target.removeEventListener('pointerdown', onTouch)
    target.removeEventListener('touchstart', onTouch)
    target.removeEventListener('keydown', onKey)
  }

  const fire = () => {
    if (tripped) return
    tripped = true
    detach()
    trip(onGesture, release)
  }

  const onAway = () => {
    if (tripped || away) return
    away = true
    awayAt = now()
  }

  const onBack = () => {
    if (tripped || !away) return
    const hiddenFor = now() - awayAt
    const endedAt = now()
    if (hiddenFor < HIDE_MS) {
      away = false
      return
    }
    // Start, fullscreen, and popup open can hide the page for a moment.
    // A hide that is already over before arming finishes is not a lock.
    if (endedAt - started < grace) {
      away = false
      return
    }
    away = false
    fire()
  }

  const onVisibility = () => {
    if (!doc) return
    if (doc.visibilityState === 'hidden') onAway()
    else onBack()
  }

  const onFocus = () => {
    if (doc && doc.visibilityState === 'hidden') return
    onBack()
  }

  const onTouch = () => {
    if (!away) return
    if (doc && doc.visibilityState === 'hidden') return
    onBack()
  }

  const onKey = (event: Event) => {
    const key = readKey(event)
    if (!key || isExitChord(key)) return
    onTouch()
  }

  doc?.addEventListener('visibilitychange', onVisibility)
  doc?.addEventListener('freeze', onAway)
  doc?.addEventListener('resume', onBack)
  target.addEventListener('pagehide', onAway)
  target.addEventListener('pageshow', onBack)
  target.addEventListener('focus', onFocus)
  target.addEventListener('pointerdown', onTouch)
  target.addEventListener('touchstart', onTouch)
  target.addEventListener('keydown', onKey)
  return detach
}

function timeoutPair(env: HoldEnv | undefined) {
  const setTimeoutFn =
    env?.setTimeout ??
    ((fn: () => void, ms: number) => window.setTimeout(fn, ms))
  const clearTimeoutFn =
    env?.clearTimeout ?? ((id: number) => window.clearTimeout(id))
  return { setTimeoutFn, clearTimeoutFn }
}

/**
 * Desktop lock. The reading at Start is ignored, and so is any
 * locked → unlocked flicker while fullscreen and popups are opening.
 * A lock that is still true once that window has passed, then an
 * unlock, releases after a short delay.
 */
export function watchScreenLock(
  detector: ScreenDetector,
  release: () => void,
  env?: HoldEnv,
) {
  const now = env?.now ?? (() => performance.now())
  const { setTimeoutFn, clearTimeoutFn } = timeoutPair(env)
  const started = now()
  const grace = env?.graceMs ?? UNLOCK_ARM_MS
  let sawLock = false
  let lockedDuringGrace = false
  let timer = 0
  let tripped = false

  const onChange = () => {
    if (tripped) return
    const next = detector.screenState
    if (now() - started < grace) {
      lockedDuringGrace = next === 'locked'
      return
    }
    if (lockedDuringGrace) {
      sawLock = true
      lockedDuringGrace = false
    }
    if (next === 'locked') {
      sawLock = true
      clearTimeoutFn(timer)
      timer = 0
      return
    }
    if (!sawLock) return
    sawLock = false
    clearTimeoutFn(timer)
    timer = setTimeoutFn(() => {
      if (tripped) return
      tripped = true
      detach()
      release()
    }, UNLOCK_DELAY_MS)
  }

  const detach = () => {
    detector.removeEventListener('change', onChange)
    clearTimeoutFn(timer)
  }

  detector.addEventListener('change', onChange)
  return detach
}

/**
 * Delayed triggers for Uppdatering, Jumpscare, and Skärmdump.
 * Unlock waits for a real lock. Return uses the local idle clock
 * immediately, so a silent IdleDetector cannot leave the page black.
 */
export function bindDelayedTrigger(
  watch: {
    mode: 'unlock' | 'return'
    detector: Promise<ScreenDetector | null>
    minutes: number
  },
  release: () => void,
  onGesture?: () => void,
  env?: HoldEnv,
) {
  let cancelled = false
  let stopDetector: () => void = () => undefined
  let stopLocal: () => void = () => undefined
  let tripped = false
  const finish = () => {
    if (tripped) return
    tripped = true
    stopLocal()
    stopDetector()
    release()
  }
  const finishFromDetector = () => {
    try {
      onGesture?.()
    } catch {
      /* audio must not block the picture */
    }
    finish()
  }
  stopLocal =
    watch.mode === 'unlock'
      ? watchUnlock(finish, onGesture, env)
      : startFallback(watch.minutes, finish, onGesture, env)

  if (watch.mode === 'unlock') {
    void watch.detector.then((detector) => {
      if (cancelled || tripped || !detector) return
      stopDetector = watchScreenLock(detector, finishFromDetector, env)
    })
  }

  return () => {
    cancelled = true
    stopLocal()
    stopDetector()
  }
}
