export type Point = { x: number; y: number; visibility: number }

export type Sample = {
  pose: Point[] | null
  blend: Partial<Record<string, number>>
  face: boolean
  peak: number
  rms: number
  now: number
}

export type TriggerHit = { holding: boolean; fire: boolean; level: number }

export type TriggerIcon =
  'arms' | 'hand' | 'head' | 'yawn' | 'smile' | 'leave' | 'cough' | 'silence'

export type Trigger = {
  id: string
  label: string
  hint: string
  icon: TriggerIcon
  defaultOn: boolean
  cooldown: [number, number]
  sounds: string[]
  speech?: string
  step: (
    sample: Sample,
    memory: Record<string, number>,
    ease: number,
  ) => TriggerHit
}

function point(pose: Point[] | null, index: number) {
  const item = pose?.[index]
  if (!item || item.visibility < 0.4) return null
  return item
}

function hold(
  hot: boolean,
  ms: number,
  sample: Sample,
  memory: Record<string, number>,
): TriggerHit {
  if (!hot) {
    memory.since = 0
    memory.latched = 0
    return { holding: false, fire: false, level: 0 }
  }
  if (!memory.since) memory.since = sample.now
  const level = Math.min(1, (sample.now - memory.since) / ms)
  if (sample.now - memory.since > ms && !memory.latched) {
    memory.latched = 1
    return { holding: true, fire: true, level: 1 }
  }
  return { holding: true, fire: false, level }
}

export const triggers: Trigger[] = [
  {
    id: 'arms-up',
    label: 'Båda armarna upp',
    hint: 'Handlederna ovanför näsan',
    icon: 'arms',
    defaultOn: true,
    cooldown: [20000, 30000],
    sounds: [
      'applause-1',
      'applause-2',
      'applause-3',
      'cheer-1',
      'cheer-2',
      'whistle-1',
      'whistle-2',
    ],
    step: (sample, memory, ease) => {
      const nose = point(sample.pose, 0)
      const left = point(sample.pose, 15)
      const right = point(sample.pose, 16)
      const margin = 0.04 / ease
      const hot = Boolean(
        nose &&
        left &&
        right &&
        left.y < nose.y - margin &&
        right.y < nose.y - margin,
      )
      return hold(hot, 500, sample, memory)
    },
  },
  {
    id: 'one-hand',
    label: 'En hand upp',
    hint: 'En handled ovanför näsan',
    icon: 'hand',
    defaultOn: true,
    cooldown: [15000, 25000],
    sounds: ['bell-1', 'bell-2'],
    speech: 'Ja? Du har en fråga?',
    step: (sample, memory, ease) => {
      const nose = point(sample.pose, 0)
      const left = point(sample.pose, 15)
      const right = point(sample.pose, 16)
      const margin = 0.02 / ease
      const leftUp = Boolean(nose && left && left.y < nose.y - margin)
      const rightUp = Boolean(nose && right && right.y < nose.y - margin)
      return hold(leftUp !== rightUp, 400, sample, memory)
    },
  },
  {
    id: 'head',
    label: 'Händer på huvudet',
    hint: 'Hand nära ansiktet',
    icon: 'head',
    defaultOn: true,
    cooldown: [15000, 25000],
    sounds: ['aww-1', 'aww-2'],
    step: (sample, memory, ease) => {
      const nose = point(sample.pose, 0)
      const left = point(sample.pose, 15)
      const right = point(sample.pose, 16)
      const limit = 0.18 / ease
      const near = (hand: Point | null) =>
        Boolean(
          nose && hand && Math.hypot(hand.x - nose.x, hand.y - nose.y) < limit,
        )
      return hold(near(left) || near(right), 400, sample, memory)
    },
  },
  {
    id: 'yawn',
    label: 'Gäsp',
    hint: 'Munnen öppen',
    icon: 'yawn',
    defaultOn: true,
    cooldown: [20000, 30000],
    sounds: ['yawn-1', 'yawn-2'],
    step: (sample, memory, ease) =>
      hold((sample.blend.jawOpen ?? 0) > 0.4 / ease, 1000, sample, memory),
  },
  {
    id: 'smile',
    label: 'Leende',
    hint: 'Mungipor upp',
    icon: 'smile',
    defaultOn: true,
    cooldown: [18000, 28000],
    sounds: ['laugh-1', 'laugh-2'],
    step: (sample, memory, ease) => {
      const smile =
        ((sample.blend.mouthSmileLeft ?? 0) +
          (sample.blend.mouthSmileRight ?? 0)) /
        2
      return hold(smile > 0.45 / ease, 400, sample, memory)
    },
  },
  {
    id: 'leave',
    label: 'Lämnar stolen',
    hint: 'Borta från bild, sen tillbaka',
    icon: 'leave',
    defaultOn: false,
    cooldown: [20000, 30000],
    sounds: ['fanfare-1', 'fanfare-2'],
    speech: 'Välkommen tillbaka!',
    step: (sample, memory) => {
      if (!sample.face) {
        if (!memory.gone) memory.gone = sample.now
        const level = Math.min(1, (sample.now - memory.gone) / 5000)
        if (sample.now - memory.gone > 5000) memory.armed = 1
        return { holding: false, fire: false, level }
      }
      if (memory.armed) {
        memory.armed = 0
        memory.gone = 0
        return { holding: true, fire: true, level: 1 }
      }
      memory.gone = 0
      return { holding: false, fire: false, level: 0 }
    },
  },
  {
    id: 'cough',
    label: 'Hosta eller nys',
    hint: 'Plötsligt ljud',
    icon: 'cough',
    defaultOn: false,
    cooldown: [8000, 14000],
    sounds: [],
    speech: 'Prosit',
    step: (sample, memory, ease) => {
      const threshold = 0.55 / ease
      const level = threshold > 0 ? Math.min(1, sample.peak / threshold) : 0
      const hot = sample.peak > threshold
      if (hot && !memory.hot) {
        memory.hot = 1
        return { holding: true, fire: true, level: 1 }
      }
      if (!hot) memory.hot = 0
      return { holding: hot, fire: false, level }
    },
  },
  {
    id: 'silence',
    label: 'Lång tystnad',
    hint: 'Tyst i tjugo sekunder',
    icon: 'silence',
    defaultOn: false,
    cooldown: [25000, 40000],
    sounds: ['knock-1', 'knock-2'],
    step: (sample, memory) => {
      if (sample.rms < 0.02) {
        if (!memory.since) memory.since = sample.now
        const level = Math.min(1, (sample.now - memory.since) / 20000)
        if (sample.now - memory.since > 20000 && !memory.latched) {
          memory.latched = 1
          return { holding: true, fire: true, level: 1 }
        }
        return { holding: true, fire: false, level }
      }
      memory.since = 0
      memory.latched = 0
      return { holding: false, fire: false, level: 0 }
    },
  },
]
