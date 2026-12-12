import { getAudioContext } from './audioContext.ts'

const ready = new Map<string, AudioBuffer>()
const pending = new Map<string, Promise<AudioBuffer | null>>()

export const clip = {
  scream: '/sounds/scream.mp3',
  crack: '/sounds/crack.mp3',
  shatter: '/sounds/shatter.mp3',
  bsod: '/sounds/bsod.mp3',
  melt: '/sounds/melt.mp3',
  notify: '/sounds/notify.mp3',
} as const

export function preloadSample(url: string): Promise<AudioBuffer | null> {
  const hit = ready.get(url)
  if (hit) return Promise.resolve(hit)
  const existing = pending.get(url)
  if (existing) return existing
  const job = load(url)
  pending.set(url, job)
  return job
}

export function preloadEffects() {
  for (const url of Object.values(clip)) void preloadSample(url)
}

export function peekSample(url: string): AudioBuffer | null {
  return ready.get(url) ?? null
}

async function load(url: string): Promise<AudioBuffer | null> {
  try {
    const response = await fetch(url)
    if (!response.ok) return null
    const bytes = await response.arrayBuffer()
    const ctx = getAudioContext()
    const buffer = await ctx.decodeAudioData(bytes.slice(0))
    ready.set(url, buffer)
    return buffer
  } catch {
    return null
  }
}

function clamp(volume: number) {
  if (!Number.isFinite(volume)) return 0
  return Math.min(1, Math.max(0, volume))
}

/** Start a cached buffer. Returns a stop function. Loops fade out. */
export function startBuffer(
  ctx: AudioContext,
  buffer: AudioBuffer,
  volume: number,
  loop: boolean,
): () => void {
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.loop = loop
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(Math.max(clamp(volume), 0.0001), ctx.currentTime)
  source.connect(gain)
  gain.connect(ctx.destination)
  source.start()
  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    const at = ctx.currentTime
    try {
      if (loop) {
        gain.gain.cancelScheduledValues(at)
        gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), at)
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.18)
        source.stop(at + 0.2)
      } else {
        source.stop()
      }
    } catch {
      /* already stopped */
    }
  }
}

/**
 * Play a preloaded sample with no extra latency when the buffer is ready.
 * A running context uses Web Audio so background tabs keep working.
 * Anything else falls back to an audio element.
 */
export function playSample(url: string, volume = 1, loop = false): () => void {
  const peak = clamp(volume)
  if (peak <= 0) return () => undefined
  let ctx: AudioContext | null = null
  try {
    ctx = getAudioContext()
    if (ctx.state === 'suspended') void ctx.resume()
  } catch {
    ctx = null
  }
  let stopped = false
  let stopBuffer: () => void = () => undefined
  let html: HTMLAudioElement | null = null
  const stop = () => {
    stopped = true
    stopBuffer()
    if (html) {
      html.loop = false
      html.pause()
    }
  }
  const playElement = () => {
    if (html || typeof Audio === 'undefined') return
    try {
      html = new Audio(url)
      html.preload = 'auto'
      html.loop = loop
      html.volume = peak
      void html.play().catch(() => undefined)
    } catch {
      /* no media element on this runtime */
    }
  }
  // Schedule on the graph even while it is resuming. That is what keeps
  // the soundboard, Hejaklacken and the chat tap working in a background tab.
  if (ctx && ctx.state !== 'closed') {
    const buffer = ready.get(url)
    if (buffer) {
      try {
        stopBuffer = startBuffer(ctx, buffer, peak, loop)
        return stop
      } catch {
        /* the element can still play */
      }
    } else {
      void preloadSample(url).then((decoded) => {
        if (stopped || !decoded || ctx.state === 'closed') {
          if (!stopped && !decoded) playElement()
          return
        }
        try {
          stopBuffer = startBuffer(ctx, decoded, peak, loop)
        } catch {
          playElement()
        }
      })
      return stop
    }
  }
  playElement()
  return stop
}
