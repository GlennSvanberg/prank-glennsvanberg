import assert from 'node:assert/strict'
import test from 'node:test'

import {
  bindDelayedTrigger,
  startFallback,
  UNLOCK_ARM_MS,
  watchActivity,
  watchUnlock,
} from './holdWatch.ts'

class PointerLike extends Event {
  clientX: number
  clientY: number
  movementX: number
  movementY: number
  pointerType: string

  constructor(
    type: string,
    init: {
      x: number
      y: number
      movementX?: number
      movementY?: number
      pointerType?: string
    },
  ) {
    super(type)
    this.clientX = init.x
    this.clientY = init.y
    this.movementX = init.movementX ?? 0
    this.movementY = init.movementY ?? 0
    this.pointerType = init.pointerType ?? 'mouse'
  }
}

class KeyLike extends Event {
  key: string
  repeat: boolean
  ctrlKey: boolean
  shiftKey: boolean

  constructor(
    key: string,
    init?: { repeat?: boolean; ctrlKey?: boolean; shiftKey?: boolean },
  ) {
    super('keydown')
    this.key = key
    this.repeat = init?.repeat ?? false
    this.ctrlKey = init?.ctrlKey ?? false
    this.shiftKey = init?.shiftKey ?? false
  }
}

function holdSlot() {
  let fn: (() => void) | null = null
  let delay = 0
  return {
    interval(next: () => void) {
      fn = next
      return 1
    },
    timeout(next: () => void, ms: number) {
      fn = next
      delay = ms
      return 1
    },
    clear() {
      fn = null
    },
    call() {
      fn?.()
    },
    delay() {
      return delay
    },
    armed() {
      return fn !== null
    },
  }
}

function clocked() {
  let time = 0
  return {
    now: () => time,
    at: (next: number) => {
      time = next
    },
  }
}

test('activity ignores touch drags and releases on a tap after the grace period', () => {
  const target = new EventTarget()
  const clock = clocked()
  let released = 0
  const stop = watchActivity(
    () => {
      released += 1
    },
    undefined,
    target,
    clock.now,
  )
  clock.at(2_000)
  target.dispatchEvent(
    new PointerLike('pointermove', {
      x: 40,
      y: 40,
      movementX: 30,
      movementY: 0,
      pointerType: 'touch',
    }),
  )
  assert.equal(released, 0)
  target.dispatchEvent(
    new PointerLike('pointerdown', { x: 40, y: 40, pointerType: 'touch' }),
  )
  assert.equal(released, 1)
  target.dispatchEvent(new Event('touchstart'))
  assert.equal(released, 1)
  stop()
})

test('activity does not release on the arming tap inside the grace period', () => {
  const target = new EventTarget()
  const clock = clocked()
  let released = false
  watchActivity(
    () => {
      released = true
    },
    undefined,
    target,
    clock.now,
  )
  clock.at(200)
  target.dispatchEvent(
    new PointerLike('pointerdown', { x: 1, y: 1, pointerType: 'touch' }),
  )
  target.dispatchEvent(new Event('touchstart'))
  assert.equal(released, false)
})

test('activity still releases on a real mouse move and ignores the exit chord', () => {
  const target = new EventTarget()
  const clock = clocked()
  let released = false
  watchActivity(
    () => {
      released = true
    },
    undefined,
    target,
    clock.now,
  )
  clock.at(2_000)
  target.dispatchEvent(
    new KeyLike('Backspace', { ctrlKey: true, shiftKey: true }),
  )
  assert.equal(released, false)
  target.dispatchEvent(
    new PointerLike('pointermove', {
      x: 0,
      y: 0,
      movementX: 12,
      movementY: 0,
      pointerType: 'mouse',
    }),
  )
  assert.equal(released, true)
})

test('activity releases on scroll after the grace period', () => {
  const target = new EventTarget()
  const clock = clocked()
  let released = false
  watchActivity(
    () => {
      released = true
    },
    undefined,
    target,
    clock.now,
  )
  clock.at(2_000)
  target.dispatchEvent(new Event('wheel'))
  assert.equal(released, true)
})

test('idle fallback arms on a tap, not only a mouse move', () => {
  const target = new EventTarget()
  const clock = clocked()
  const slot = holdSlot()
  let released = false
  startFallback(
    1,
    () => {
      released = true
    },
    undefined,
    {
      target,
      now: clock.now,
      setInterval: (fn) => slot.interval(fn),
      clearInterval: () => slot.clear(),
    },
  )
  target.dispatchEvent(
    new PointerLike('pointerdown', { x: 2, y: 2, pointerType: 'touch' }),
  )
  assert.equal(released, false)
  clock.at(60_000)
  slot.call()
  target.dispatchEvent(new Event('touchstart'))
  assert.equal(released, true)
})

test('idle fallback still releases on mouse movement once armed', () => {
  const target = new EventTarget()
  const clock = clocked()
  const slot = holdSlot()
  let released = false
  startFallback(
    1,
    () => {
      released = true
    },
    undefined,
    {
      target,
      now: clock.now,
      setInterval: (fn) => slot.interval(fn),
      clearInterval: () => undefined,
    },
  )
  clock.at(60_000)
  slot.call()
  target.dispatchEvent(
    new PointerLike('pointermove', {
      x: 30,
      y: 4,
      movementX: 12,
      movementY: 0,
      pointerType: 'mouse',
    }),
  )
  assert.equal(released, true)
})

test('the exit chord does not fire an armed idle fallback', () => {
  const target = new EventTarget()
  const clock = clocked()
  const slot = holdSlot()
  let released = false
  startFallback(
    1,
    () => {
      released = true
    },
    undefined,
    {
      target,
      now: clock.now,
      setInterval: (fn) => slot.interval(fn),
      clearInterval: () => undefined,
    },
  )
  clock.at(60_000)
  slot.call()
  target.dispatchEvent(
    new KeyLike('Backspace', { ctrlKey: true, shiftKey: true }),
  )
  assert.equal(released, false)
})

function visibleDoc(target: EventTarget, read: () => string) {
  const doc = target as EventTarget & { visibilityState: string }
  Object.defineProperty(doc, 'visibilityState', {
    configurable: true,
    get() {
      return read()
    },
  })
  return doc
}

test('a short hide does not unlock, a real lock releases as soon as the screen is back', () => {
  const target = new EventTarget()
  const clock = clocked()
  let visibilityState = 'visible'
  let released = false
  const doc = visibleDoc(target, () => visibilityState)
  watchUnlock(
    () => {
      released = true
    },
    undefined,
    { target, document: doc, now: clock.now },
  )
  const armed = UNLOCK_ARM_MS
  visibilityState = 'hidden'
  clock.at(armed + 100)
  target.dispatchEvent(new Event('visibilitychange'))
  visibilityState = 'visible'
  clock.at(armed + 200)
  target.dispatchEvent(new Event('visibilitychange'))
  assert.equal(released, false)

  visibilityState = 'hidden'
  clock.at(armed + 400)
  target.dispatchEvent(new Event('visibilitychange'))
  visibilityState = 'visible'
  clock.at(armed + 1000)
  target.dispatchEvent(new Event('visibilitychange'))
  assert.equal(released, true)
})

test('focus after a lock releases when the visibility event was missed', () => {
  const target = new EventTarget()
  const clock = clocked()
  let visibilityState = 'visible'
  let released = false
  const doc = visibleDoc(target, () => visibilityState)
  watchUnlock(
    () => {
      released = true
    },
    undefined,
    { target, document: doc, now: clock.now },
  )
  visibilityState = 'hidden'
  clock.at(UNLOCK_ARM_MS + 100)
  target.dispatchEvent(new Event('visibilitychange'))
  visibilityState = 'visible'
  clock.at(UNLOCK_ARM_MS + 800)
  target.dispatchEvent(new Event('focus'))
  assert.equal(released, true)
})

test('a tap does not unlock until the screen has been locked', () => {
  const target = new EventTarget()
  const clock = clocked()
  let visibilityState = 'visible'
  let released = false
  const doc = visibleDoc(target, () => visibilityState)
  watchUnlock(
    () => {
      released = true
    },
    undefined,
    { target, document: doc, now: clock.now },
  )
  clock.at(5_000)
  target.dispatchEvent(
    new PointerLike('pointerdown', { x: 8, y: 8, pointerType: 'touch' }),
  )
  assert.equal(released, false)
  visibilityState = 'hidden'
  clock.at(5_100)
  target.dispatchEvent(new Event('pagehide'))
  visibilityState = 'visible'
  clock.at(6_000)
  target.dispatchEvent(new Event('pageshow'))
  assert.equal(released, true)
})

test('coming back after the idle window releases without a pointer', () => {
  const target = new EventTarget()
  const clock = clocked()
  let visibilityState = 'visible'
  let released = false
  const doc = visibleDoc(target, () => visibilityState)
  startFallback(
    1,
    () => {
      released = true
    },
    undefined,
    {
      target,
      document: doc,
      now: clock.now,
      setInterval: () => 1,
      clearInterval: () => undefined,
    },
  )
  visibilityState = 'hidden'
  clock.at(0)
  target.dispatchEvent(new Event('visibilitychange'))
  visibilityState = 'visible'
  clock.at(60_000)
  target.dispatchEvent(new Event('visibilitychange'))
  assert.equal(released, true)
})

class FakeScreen {
  screenState: 'locked' | 'unlocked' = 'unlocked'
  private listeners = new Set<() => void>()

  addEventListener(_type: 'change', listener: () => void) {
    this.listeners.add(listener)
  }

  removeEventListener(_type: 'change', listener: () => void) {
    this.listeners.delete(listener)
  }

  set(screen: 'locked' | 'unlocked') {
    this.screenState = screen
    for (const listener of this.listeners) listener()
  }
}

test('activity releases on mousemove after the grace period', () => {
  const target = new EventTarget()
  const clock = clocked()
  let released = false
  watchActivity(
    () => {
      released = true
    },
    undefined,
    target,
    clock.now,
  )
  clock.at(2_000)
  target.dispatchEvent(
    new PointerLike('mousemove', {
      x: 20,
      y: 0,
      movementX: 12,
      movementY: 0,
    }),
  )
  assert.equal(released, true)
})

test('uppdatering unlock ignores start, focus, fullscreen, and a screen flicker', async () => {
  const target = new EventTarget()
  const clock = clocked()
  const slot = holdSlot()
  const screen = new FakeScreen()
  let visibilityState = 'visible'
  let released = false
  screen.screenState = 'locked'
  bindDelayedTrigger(
    { mode: 'unlock', minutes: 1, detector: Promise.resolve(screen) },
    () => {
      released = true
    },
    undefined,
    {
      target,
      document: visibleDoc(target, () => visibilityState),
      now: clock.now,
      setTimeout: (fn, ms) => slot.timeout(fn, ms),
      clearTimeout: () => slot.clear(),
    },
  )
  await Promise.resolve()
  screen.set('unlocked')
  visibilityState = 'hidden'
  target.dispatchEvent(new Event('visibilitychange'))
  target.dispatchEvent(new Event('pagehide'))
  visibilityState = 'visible'
  clock.at(700)
  target.dispatchEvent(new Event('visibilitychange'))
  target.dispatchEvent(new Event('pageshow'))
  target.dispatchEvent(new Event('focus'))
  clock.at(1_200)
  screen.set('locked')
  screen.set('unlocked')
  assert.equal(released, false)
  assert.equal(slot.armed(), false)
})

test('uppdatering unlock releases only after a real lock and unlock', async () => {
  const target = new EventTarget()
  const clock = clocked()
  const slot = holdSlot()
  const screen = new FakeScreen()
  let released = false
  bindDelayedTrigger(
    { mode: 'unlock', minutes: 1, detector: Promise.resolve(screen) },
    () => {
      released = true
    },
    undefined,
    {
      target,
      document: visibleDoc(target, () => 'visible'),
      now: clock.now,
      setTimeout: (fn, ms) => slot.timeout(fn, ms),
      clearTimeout: () => slot.clear(),
    },
  )
  await Promise.resolve()
  clock.at(UNLOCK_ARM_MS + 500)
  screen.set('locked')
  assert.equal(released, false)
  clock.at(UNLOCK_ARM_MS + 4_000)
  screen.set('unlocked')
  assert.equal(released, false)
  assert.equal(slot.delay(), 2_000)
  slot.call()
  assert.equal(released, true)
})

test('android unlock releases on hide then show after arming, not on the start click', () => {
  const target = new EventTarget()
  const clock = clocked()
  let visibilityState = 'visible'
  let released = false
  bindDelayedTrigger(
    { mode: 'unlock', minutes: 1, detector: Promise.resolve(null) },
    () => {
      released = true
    },
    undefined,
    {
      target,
      document: visibleDoc(target, () => visibilityState),
      now: clock.now,
    },
  )
  target.dispatchEvent(
    new PointerLike('pointerdown', { x: 4, y: 4, pointerType: 'touch' }),
  )
  visibilityState = 'hidden'
  clock.at(100)
  target.dispatchEvent(new Event('visibilitychange'))
  visibilityState = 'visible'
  clock.at(800)
  target.dispatchEvent(new Event('visibilitychange'))
  target.dispatchEvent(new Event('focus'))
  assert.equal(released, false)

  visibilityState = 'hidden'
  clock.at(UNLOCK_ARM_MS + 200)
  target.dispatchEvent(new Event('visibilitychange'))
  visibilityState = 'visible'
  clock.at(UNLOCK_ARM_MS + 900)
  target.dispatchEvent(new Event('visibilitychange'))
  assert.equal(released, true)
})

test('jumpscare return on a visible desktop waits out the idle window, then the mouse', () => {
  const target = new EventTarget()
  const clock = clocked()
  const slot = holdSlot()
  let released = false
  bindDelayedTrigger(
    {
      mode: 'return',
      minutes: 1,
      detector: new Promise(() => undefined),
    },
    () => {
      released = true
    },
    undefined,
    {
      target,
      document: visibleDoc(target, () => 'visible'),
      now: clock.now,
      setInterval: (fn) => slot.interval(fn),
      clearInterval: () => slot.clear(),
    },
  )
  clock.at(30_000)
  target.dispatchEvent(
    new PointerLike('pointermove', {
      x: 2,
      y: 2,
      movementX: 1,
      movementY: 0,
    }),
  )
  clock.at(60_000)
  slot.call()
  target.dispatchEvent(
    new PointerLike('pointermove', {
      x: 3,
      y: 2,
      movementX: 1,
      movementY: 0,
    }),
  )
  assert.equal(released, false)
  target.dispatchEvent(
    new PointerLike('mousemove', {
      x: 40,
      y: 2,
      movementX: 20,
      movementY: 0,
    }),
  )
  assert.equal(released, true)
})

test('a mouse move before the idle window does not release jumpscare', () => {
  const target = new EventTarget()
  const clock = clocked()
  const slot = holdSlot()
  let released = false
  bindDelayedTrigger(
    { mode: 'return', minutes: 1, detector: Promise.resolve(null) },
    () => {
      released = true
    },
    undefined,
    {
      target,
      now: clock.now,
      setInterval: (fn) => slot.interval(fn),
      clearInterval: () => slot.clear(),
    },
  )
  clock.at(10_000)
  target.dispatchEvent(
    new PointerLike('pointermove', {
      x: 40,
      y: 0,
      movementX: 20,
      movementY: 0,
    }),
  )
  clock.at(60_000)
  slot.call()
  assert.equal(released, false)
  clock.at(70_000)
  slot.call()
  target.dispatchEvent(
    new PointerLike('pointermove', {
      x: 80,
      y: 0,
      movementX: 20,
      movementY: 0,
    }),
  )
  assert.equal(released, true)
})

test('return still releases on the next key after a visible idle, with no detector', () => {
  const target = new EventTarget()
  const clock = clocked()
  const slot = holdSlot()
  let released = false
  bindDelayedTrigger(
    { mode: 'return', minutes: 1, detector: Promise.resolve(null) },
    () => {
      released = true
    },
    undefined,
    {
      target,
      now: clock.now,
      setInterval: (fn) => slot.interval(fn),
      clearInterval: () => slot.clear(),
    },
  )
  clock.at(60_000)
  slot.call()
  target.dispatchEvent(new KeyLike('a'))
  assert.equal(released, true)
})
