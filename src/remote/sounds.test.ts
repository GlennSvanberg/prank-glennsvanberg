import assert from 'node:assert/strict'
import test from 'node:test'

import { soundboard, soundFile } from './sounds.ts'

test('every soundboard clip except speech points at a board mp3', () => {
  for (const sound of soundboard) {
    if (sound.id === 'nej') assert.equal(soundFile(sound.id), null)
    else assert.equal(soundFile(sound.id), `/sounds/board/${sound.id}.mp3`)
  }
  assert.equal(soundFile('missing'), null)
})
