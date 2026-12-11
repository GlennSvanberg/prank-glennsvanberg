import assert from 'node:assert/strict'
import test from 'node:test'

import { bindWhenUnheard, planScream, unlockContext } from './audio.ts'

test('a running audio context keeps the synthesized scream', () => {
  assert.equal(planScream('running'), 'graph')
})

test('a suspended audio context uses the unlocked media element', () => {
  assert.equal(planScream('suspended'), 'html')
  assert.equal(planScream('interrupted'), 'html')
})

class KeyLike extends Event {
  key: string
  ctrlKey: boolean
  shiftKey: boolean

  constructor(key: string, init?: { ctrlKey?: boolean; shiftKey?: boolean }) {
    super('keydown')
    this.key = key
    this.ctrlKey = init?.ctrlKey ?? false
    this.shiftKey = init?.shiftKey ?? false
  }
}

test('a blocked scream stays armed until the next tap plays it', () => {
  const target = new EventTarget()
  let plays = 0
  let heard = false
  const stop = bindWhenUnheard(target, () => {
    plays += 1
    heard = plays >= 2
    return heard
  })
  target.dispatchEvent(new Event('pointerdown'))
  assert.equal(plays, 1)
  assert.equal(heard, false)
  target.dispatchEvent(new Event('touchstart'))
  assert.equal(plays, 2)
  target.dispatchEvent(new Event('pointerdown'))
  assert.equal(plays, 2)
  stop()
})

test('the exit chord does not count as the scream gesture', () => {
  const target = new EventTarget()
  let plays = 0
  bindWhenUnheard(target, () => {
    plays += 1
    return true
  })
  target.dispatchEvent(
    new KeyLike('Backspace', { ctrlKey: true, shiftKey: true }),
  )
  assert.equal(plays, 0)
  target.dispatchEvent(new KeyLike('a'))
  assert.equal(plays, 1)
})

test('unlocking resolves when the silent buffer cannot start', async () => {
  const ctx = {
    state: 'suspended',
    sampleRate: 8000,
    currentTime: 0,
    destination: {},
    resume() {
      this.state = 'running'
      return Promise.resolve()
    },
    createBuffer() {
      return { getChannelData: () => new Float32Array(8) }
    },
    createBufferSource() {
      return {
        buffer: null as unknown,
        connect() {
          return undefined
        },
        start() {
          throw new Error('suspended')
        },
      }
    },
    createGain() {
      return {
        gain: {
          value: 0,
          setValueAtTime() {
            return undefined
          },
          exponentialRampToValueAtTime() {
            return undefined
          },
        },
        connect() {
          return undefined
        },
      }
    },
  }
  await assert.doesNotReject(() =>
    unlockContext(ctx as unknown as AudioContext),
  )
  assert.equal(ctx.state, 'running')
})
