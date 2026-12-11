import assert from 'node:assert/strict'
import test from 'node:test'

import { startFallback, watchActivity, watchUnlock } from './holdWatch.ts'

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
      x: 3,
      y: 4,
      movementX: 4,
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
  visibilityState = 'hidden'
  clock.at(0)
  target.dispatchEvent(new Event('visibilitychange'))
  visibilityState = 'visible'
  clock.at(100)
  target.dispatchEvent(new Event('visibilitychange'))
  assert.equal(released, false)

  visibilityState = 'hidden'
  clock.at(200)
  target.dispatchEvent(new Event('visibilitychange'))
  visibilityState = 'visible'
  clock.at(800)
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
  clock.at(0)
  target.dispatchEvent(new Event('visibilitychange'))
  visibilityState = 'visible'
  clock.at(900)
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
