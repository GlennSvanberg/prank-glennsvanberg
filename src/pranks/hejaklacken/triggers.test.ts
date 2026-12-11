import assert from 'node:assert/strict'
import test from 'node:test'

import { triggers } from './triggers.ts'
import type { Point, Sample } from './triggers.ts'

function sample(patch: Partial<Sample>): Sample {
  return {
    pose: null,
    blend: {},
    face: true,
    peak: 0,
    rms: 0.1,
    now: 0,
    ...patch,
  }
}

function poseWith(points: Record<number, Point>): Point[] {
  const pose = Array.from({ length: 33 }, () => ({
    x: 0.5,
    y: 0.6,
    visibility: 1,
  }))
  for (const [index, point] of Object.entries(points))
    pose[Number(index)] = point
  return pose
}

const armsUp = poseWith({
  0: { x: 0.5, y: 0.4, visibility: 1 },
  15: { x: 0.3, y: 0.1, visibility: 1 },
  16: { x: 0.7, y: 0.1, visibility: 1 },
})

test('both wrists above the nose charge and fire once', () => {
  const trigger = triggers.find((item) => item.id === 'arms-up')
  assert.ok(trigger)
  const memory: Record<string, number> = {}
  const started = trigger.step(sample({ pose: armsUp, now: 1000 }), memory, 1)
  assert.equal(started.fire, false)
  assert.equal(started.level, 0)
  const mid = trigger.step(sample({ pose: armsUp, now: 1250 }), memory, 1)
  assert.equal(mid.fire, false)
  assert.ok(mid.level > 0.4 && mid.level < 1)
  const fired = trigger.step(sample({ pose: armsUp, now: 1501 }), memory, 1)
  assert.equal(fired.fire, true)
  assert.equal(fired.level, 1)
  const held = trigger.step(sample({ pose: armsUp, now: 1800 }), memory, 1)
  assert.equal(held.fire, false)
  assert.equal(held.holding, true)
})

test('hidden wrists do not count as arms up', () => {
  const trigger = triggers.find((item) => item.id === 'arms-up')
  assert.ok(trigger)
  const pose = poseWith({
    0: { x: 0.5, y: 0.4, visibility: 1 },
    15: { x: 0.3, y: 0.1, visibility: 0.1 },
    16: { x: 0.7, y: 0.1, visibility: 0.1 },
  })
  const hit = trigger.step(sample({ pose, now: 2000 }), {}, 1)
  assert.equal(hit.level, 0)
  assert.equal(hit.fire, false)
})

test('a smile uses the average of both mouth corners', () => {
  const trigger = triggers.find((item) => item.id === 'smile')
  assert.ok(trigger)
  const memory: Record<string, number> = {}
  const cold = trigger.step(
    sample({ blend: { mouthSmileLeft: 0.2, mouthSmileRight: 0.2 }, now: 100 }),
    memory,
    1,
  )
  assert.equal(cold.level, 0)
  trigger.step(
    sample({ blend: { mouthSmileLeft: 0.8, mouthSmileRight: 0.8 }, now: 100 }),
    memory,
    1,
  )
  const fired = trigger.step(
    sample({ blend: { mouthSmileLeft: 0.8, mouthSmileRight: 0.8 }, now: 501 }),
    memory,
    1,
  )
  assert.equal(fired.fire, true)
})
