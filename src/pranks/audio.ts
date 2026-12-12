import { getAudioContext } from './audioContext.ts'
import {
  clip,
  peekSample,
  playSample,
  preloadEffects,
  preloadSample,
  startBuffer,
} from './samples.ts'

export { getAudioContext }

let keeper: OscillatorNode | null = null
let screamAudio: HTMLAudioElement | null = null
let sinkUrl: string | null = null
let sink: HTMLAudioElement | null = null
let screamHold = true

/** A running context plays the decoded recording. Anything else uses the primed audio element. */
export function planScream(state: string): 'graph' | 'html' {
  return state === 'running' ? 'graph' : 'html'
}

/** Resume and poke the output device. Failures stay inside the promise. */
export function unlockContext(ctx: AudioContext): Promise<void> {
  try {
    const resume = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve()
    try {
      const rate =
        Number.isFinite(ctx.sampleRate) && ctx.sampleRate > 0
          ? ctx.sampleRate
          : 44100
      const length = Math.max(1, Math.floor(rate * 0.05))
      const buffer = ctx.createBuffer(1, length, rate)
      const source = ctx.createBufferSource()
      source.buffer = buffer
      const gain = ctx.createGain()
      gain.gain.value = 0.0001
      source.connect(gain)
      gain.connect(ctx.destination)
      source.start()
    } catch {
      /* a suspended device can reject the buffer; resume was still requested */
    }
    return Promise.resolve(resume).then(
      () => undefined,
      () => undefined,
    )
  } catch {
    return Promise.resolve()
  }
}

function writeWav(samples: Int16Array, rate: number) {
  const buffer = new ArrayBuffer(44 + samples.length * 2)
  const view = new DataView(buffer)
  const text = (offset: number, value: string) => {
    for (let i = 0; i < value.length; i++)
      view.setUint8(offset + i, value.charCodeAt(i))
  }
  text(0, 'RIFF')
  view.setUint32(4, 36 + samples.length * 2, true)
  text(8, 'WAVE')
  text(12, 'fmt ')
  view.setUint32(16, 16, true)
  view.setUint16(20, 1, true)
  view.setUint16(22, 1, true)
  view.setUint32(24, rate, true)
  view.setUint32(28, rate * 2, true)
  view.setUint16(32, 2, true)
  view.setUint16(34, 16, true)
  text(36, 'data')
  view.setUint32(40, samples.length * 2, true)
  let offset = 44
  for (let i = 0; i < samples.length; i++, offset += 2)
    view.setInt16(offset, samples[i], true)
  return URL.createObjectURL(new Blob([buffer], { type: 'audio/wav' }))
}

function silentWavUrl() {
  const rate = 8000
  return writeWav(new Int16Array(Math.floor(rate * 0.05)), rate)
}

function holdHtmlSink() {
  if (typeof Audio === 'undefined') return
  try {
    if (!sinkUrl) sinkUrl = silentWavUrl()
    if (!sink) {
      sink = new Audio(sinkUrl)
      sink.loop = true
      sink.volume = 0.001
    }
    void sink.play().catch(() => undefined)
  } catch {
    /* no media element on this runtime */
  }
}

function primeScreamElement() {
  if (typeof Audio === 'undefined') return
  try {
    if (!screamAudio) {
      screamAudio = new Audio(clip.scream)
      screamAudio.preload = 'auto'
      screamAudio.setAttribute('playsinline', 'true')
    }
    screamHold = true
    screamAudio.volume = 0
    const pending = screamAudio.play()
    void Promise.resolve(pending).then(
      () => {
        if (!screamHold || !screamAudio) return
        screamAudio.pause()
        screamAudio.currentTime = 0
      },
      () => undefined,
    )
  } catch {
    /* priming is best-effort */
  }
}

function playHtmlScream(volume: number): Promise<boolean> {
  if (typeof Audio === 'undefined') return Promise.resolve(false)
  try {
    if (!screamAudio) primeScreamElement()
    if (!screamAudio) return Promise.resolve(false)
    screamHold = false
    screamAudio.volume = Math.min(1, Math.max(0, volume))
    try {
      screamAudio.currentTime = 0
    } catch {
      /* not seekable yet */
    }
    return Promise.resolve(screamAudio.play()).then(
      () => true,
      () => false,
    )
  } catch {
    return Promise.resolve(false)
  }
}

/** Near-silent tone so Chrome keeps the unlocked graph alive after Start. */
export function keepAudioAlive() {
  const ctx = getAudioContext()
  if (keeper) return
  try {
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.frequency.value = 18
    gain.gain.value = 0.0008
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start()
    keeper = osc
  } catch {
    /* the scare can still play without the keeper */
  }
}

/** Call synchronously inside the Start click so audio is allowed to play. */
export function unlockAudio(): Promise<void> {
  const ctx = getAudioContext()
  holdHtmlSink()
  primeScreamElement()
  preloadEffects()
  void preloadSample(clip.scream)
  keepAudioAlive()
  return unlockContext(ctx)
}

/** Warm two-note Teams chat ping from public/sounds/notify.mp3. Not a Microsoft recording. */
export function playNotify() {
  keepAudioAlive()
  playSample(clip.notify, 0.9)
}

export function playCrack() {
  keepAudioAlive()
  playSample(clip.crack, 1)
}

export function playShatter() {
  keepAudioAlive()
  playSample(clip.shatter, 1)
}

let screamSent = false
let screamBusy = false
let screamAttempt = 0

export function resetScreamPlayback() {
  screamAttempt += 1
  screamSent = false
  screamBusy = false
}

/**
 * Play the yell now. A running context uses the decoded recording.
 * Otherwise the primed audio element plays, which is what Android allows
 * inside a tap. `force` starts another attempt when the visibility
 * handler was blocked.
 */
export function playScreamNow(volume: number, force = false) {
  if (screamSent) return
  if (screamBusy && !force) return
  const peak = Math.min(0.9, Math.max(0, volume))
  if (peak <= 0) return
  const token = ++screamAttempt
  screamBusy = true
  const finish = (ok: boolean) => {
    if (token !== screamAttempt) return
    if (ok) screamSent = true
    else screamBusy = false
  }
  let ctx: AudioContext
  try {
    ctx = getAudioContext()
  } catch {
    finish(false)
    return
  }
  try {
    void ctx.resume()
  } catch {
    /* resume can throw if the context is closed */
  }
  if (planScream(ctx.state) === 'graph') {
    try {
      const buffer = peekSample(clip.scream)
      if (buffer) {
        startBuffer(ctx, buffer, peak, false)
        screamSent = true
        return
      }
    } catch {
      /* the element can still play */
    }
  }
  void playHtmlScream(volume).then(finish)
}

function isExitChordEvent(event: Event) {
  if (!('key' in event)) return false
  const key = event as Event & {
    key?: string
    ctrlKey?: boolean
    shiftKey?: boolean
  }
  return (
    key.ctrlKey === true && key.shiftKey === true && key.key === 'Backspace'
  )
}

/**
 * visibilitychange is not a user gesture, so play() there is often rejected.
 * Keep this listener until a tap or key actually starts the yell.
 */
export function bindWhenUnheard(target: EventTarget, play: () => boolean) {
  const onGesture = (event: Event) => {
    if (isExitChordEvent(event)) return
    if (play()) detach()
  }
  const detach = () => {
    target.removeEventListener('pointerdown', onGesture)
    target.removeEventListener('touchstart', onGesture)
    target.removeEventListener('keydown', onGesture)
  }
  target.addEventListener('pointerdown', onGesture)
  target.addEventListener('touchstart', onGesture)
  target.addEventListener('keydown', onGesture)
  return detach
}

export function bindScreamRetry(volume: number, target: EventTarget = window) {
  return bindWhenUnheard(target, () => {
    playScreamNow(volume, true)
    return screamSent
  })
}

/** Recorded yell plus a short horn stab. Volume is 0–1. */
export function playScream(volume: number) {
  playScreamNow(volume)
}

export function playBsod() {
  keepAudioAlive()
  playSample(clip.bsod, 0.85)
}

/** Bubbling loop for the melt effect. Returns a stop function. */
export function startMeltSound(): () => void {
  keepAudioAlive()
  return playSample(clip.melt, 0.75, true)
}
