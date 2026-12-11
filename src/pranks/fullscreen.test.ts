import assert from 'node:assert/strict'
import test from 'node:test'

import { requestFullscreenSafe } from './fullscreen.ts'

test('a rejected fullscreen promise does not throw', () => {
  assert.doesNotThrow(() => {
    requestFullscreenSafe({
      fullscreenElement: null,
      documentElement: {
        requestFullscreen: () => Promise.reject(new Error('not allowed')),
      },
    })
  })
})

test('a synchronous fullscreen throw does not escape', () => {
  assert.doesNotThrow(() => {
    requestFullscreenSafe({
      fullscreenElement: null,
      documentElement: {
        requestFullscreen: () => {
          throw new TypeError('requestFullscreen is not supported here')
        },
      },
    })
  })
})

test('missing requestFullscreen falls back to the webkit method', () => {
  let called = false
  requestFullscreenSafe({
    fullscreenElement: null,
    documentElement: {
      webkitRequestFullscreen: () => {
        called = true
      },
    },
  })
  assert.equal(called, true)
})

test('an existing fullscreen session is left alone', () => {
  let called = false
  requestFullscreenSafe({
    fullscreenElement: {},
    documentElement: {
      requestFullscreen: () => {
        called = true
        return Promise.resolve()
      },
    },
  })
  assert.equal(called, false)
})
