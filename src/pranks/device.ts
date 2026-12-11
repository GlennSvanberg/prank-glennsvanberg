type Point = { x: number; y: number; pointerType: string }

const TOUCH_EXIT_MS = 800
const TOUCH_EXIT_SLOP = 18

function readPoint(event: Event): Point | null {
  if (!('clientX' in event) || !('clientY' in event)) return null
  const point = event as Event & {
    clientX: number
    clientY: number
    pointerType?: string
  }
  if (typeof point.clientX !== 'number' || typeof point.clientY !== 'number')
    return null
  return {
    x: point.clientX,
    y: point.clientY,
    pointerType: point.pointerType ?? 'mouse',
  }
}

/** One history entry so the Android back gesture leaves the prank cleanly. */
export function bindPrankBack(
  history: {
    pushState: (state: unknown, title: string) => void
    target: EventTarget
  },
  onExit: () => void,
) {
  history.pushState({ prankLive: true }, '')
  const onPop = () => onExit()
  history.target.addEventListener('popstate', onPop)
  return () => history.target.removeEventListener('popstate', onPop)
}

/** Long-press exit for touch screens. A mouse hold does not count. */
export function bindTouchExit(
  target: EventTarget,
  exit: () => void,
  timers?: {
    setTimeout: (fn: () => void, ms: number) => number
    clearTimeout: (id: number) => void
    ms?: number
    slop?: number
  },
) {
  const wait = timers?.ms ?? TOUCH_EXIT_MS
  const slop = timers?.slop ?? TOUCH_EXIT_SLOP
  const schedule = timers?.setTimeout ?? ((fn, ms) => window.setTimeout(fn, ms))
  const cancel = timers?.clearTimeout ?? ((id) => window.clearTimeout(id))
  let timer: number | null = null
  let origin: Point | null = null

  const clear = () => {
    if (timer !== null) cancel(timer)
    timer = null
    origin = null
  }

  const down = (event: Event) => {
    const point = readPoint(event)
    if (!point) return
    if (point.pointerType !== 'touch' && point.pointerType !== 'pen') return
    origin = point
    if (timer !== null) cancel(timer)
    timer = schedule(() => {
      timer = null
      exit()
    }, wait)
  }

  const move = (event: Event) => {
    if (!origin) return
    const point = readPoint(event)
    if (!point) return
    if (Math.hypot(point.x - origin.x, point.y - origin.y) > slop) clear()
  }

  target.addEventListener('pointerdown', down)
  target.addEventListener('pointermove', move)
  target.addEventListener('pointerup', clear)
  target.addEventListener('pointercancel', clear)
  return () => {
    clear()
    target.removeEventListener('pointerdown', down)
    target.removeEventListener('pointermove', move)
    target.removeEventListener('pointerup', clear)
    target.removeEventListener('pointercancel', clear)
  }
}

export function pulseScare(
  vibrate: ((pattern: number[]) => boolean) | undefined = typeof navigator !==
    'undefined' && typeof navigator.vibrate === 'function'
    ? (pattern) => navigator.vibrate(pattern)
    : undefined,
) {
  try {
    if (!vibrate) return false
    return vibrate([40, 30, 90, 40, 180]) !== false
  } catch {
    return false
  }
}
