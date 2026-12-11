import assert from 'node:assert/strict'
import test from 'node:test'

import { armPrankEnvironment } from './arm.ts'

test('audio unlock runs before fullscreen and a fullscreen throw still finishes arming', () => {
  const order: string[] = []
  const lock = { current: null as { release: () => Promise<void> } | null }
  armPrankEnvironment(
    lock,
    {},
    {
      unlock: () => {
        order.push('unlock')
      },
      fullscreen: () => {
        order.push('fullscreen')
        throw new Error('Android denied fullscreen')
      },
      wake: () => {
        order.push('wake')
        return Promise.resolve({ release: () => Promise.resolve() })
      },
    },
  )
  assert.deepEqual(order, ['unlock', 'fullscreen', 'wake'])
})

test('fullscreen can be skipped without skipping audio unlock', () => {
  const order: string[] = []
  armPrankEnvironment(
    { current: null },
    { fullscreen: false },
    {
      unlock: () => order.push('unlock'),
      fullscreen: () => order.push('fullscreen'),
      wake: () => {
        order.push('wake')
        return Promise.resolve(null)
      },
    },
  )
  assert.deepEqual(order, ['unlock', 'wake'])
})
