import assert from 'node:assert/strict'
import test from 'node:test'

import { bindPrankBack, bindTouchExit, pulseScare } from './device.ts'

function holdSlot() {
  let fn: (() => void) | null = null
  return {
    arm(next: () => void) {
      fn = next
      return 1
    },
    clear() {
      fn = null
    },
    call() {
      fn?.()
    },
    run() {
      const current = fn
      if (!current) throw new Error('expected a timer')
      current()
    },
    armed() {
      return fn !== null
    },
  }
}

class PointerLike extends Event {
  clientX: number
  clientY: number
  pointerType: string

  constructor(
    type: string,
    init: { x: number; y: number; pointerType?: string },
  ) {
    super(type)
    this.clientX = init.x
    this.clientY = init.y
    this.pointerType = init.pointerType ?? 'mouse'
  }
}

test('back navigation exits the live prank', () => {
  const target = new EventTarget()
  let pushed = false
  let exited = false
  const stop = bindPrankBack(
    {
      pushState: () => {
        pushed = true
      },
      target,
    },
    () => {
      exited = true
    },
  )
  assert.equal(pushed, true)
  assert.equal(exited, false)
  target.dispatchEvent(new Event('popstate'))
  assert.equal(exited, true)
  stop()
  target.dispatchEvent(new Event('popstate'))
  assert.equal(exited, true)
})

test('a long touch exits and a mouse hold does not', () => {
  const target = new EventTarget()
  const slot = holdSlot()
  let exited = 0
  bindTouchExit(
    target,
    () => {
      exited += 1
    },
    {
      setTimeout: (fn) => slot.arm(fn),
      clearTimeout: () => slot.clear(),
    },
  )
  target.dispatchEvent(
    new PointerLike('pointerdown', { x: 4, y: 4, pointerType: 'mouse' }),
  )
  slot.call()
  assert.equal(exited, 0)
  target.dispatchEvent(
    new PointerLike('pointerdown', { x: 4, y: 4, pointerType: 'touch' }),
  )
  assert.equal(exited, 0)
  slot.run()
  assert.equal(exited, 1)
})

test('moving a finger cancels the touch exit', () => {
  const target = new EventTarget()
  const slot = holdSlot()
  let exited = false
  bindTouchExit(
    target,
    () => {
      exited = true
    },
    {
      setTimeout: (fn) => slot.arm(fn),
      clearTimeout: () => slot.clear(),
    },
  )
  target.dispatchEvent(
    new PointerLike('pointerdown', { x: 0, y: 0, pointerType: 'touch' }),
  )
  target.dispatchEvent(
    new PointerLike('pointermove', { x: 40, y: 0, pointerType: 'touch' }),
  )
  assert.equal(slot.armed(), false)
  assert.equal(exited, false)
})

test('vibration is optional', () => {
  const patterns: number[][] = []
  pulseScare((pattern) => {
    patterns.push(pattern)
    return true
  })
  assert.equal(patterns.length, 1)
  assert.ok(patterns[0].length >= 3)
  assert.doesNotThrow(() => {
    pulseScare(() => {
      throw new Error('no vibrator')
    })
  })
  assert.doesNotThrow(() => pulseScare(undefined))
})
