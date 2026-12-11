let context: AudioContext | null = null
let keeper: OscillatorNode | null = null
let screamUrl: string | null = null
let screamAudio: HTMLAudioElement | null = null
let sinkUrl: string | null = null
let sink: HTMLAudioElement | null = null
let screamHold = true

export function getAudioContext(): AudioContext {
  if (!context) {
    const legacy = (
      window as unknown as { webkitAudioContext?: typeof AudioContext }
    ).webkitAudioContext
    const Ctor = legacy ?? window.AudioContext
    context = new Ctor()
  }
  return context
}

/** A running context plays the synth. Anything else uses the primed <audio>. */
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

function noiseBuffer(ctx: AudioContext, seconds: number) {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
  return buffer
}

function envGain(
  ctx: AudioContext,
  start: number,
  peak: number,
  seconds: number,
) {
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(peak, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds)
  return gain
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

function screamWavUrl() {
  const rate = 22050
  const length = Math.floor(rate * 0.7)
  const pcm = new Int16Array(length)
  for (let i = 0; i < length; i++) {
    const t = i / rate
    const freq = 520 * Math.pow(180 / 520, Math.min(1, t / 0.65))
    const tone = Math.sin(2 * Math.PI * freq * t) > 0 ? 1 : -1
    const noise = Math.random() * 2 - 1
    const env = Math.min(1, t / 0.015) * Math.exp(-t * 1.5)
    const sample = (tone * 0.62 + noise * 0.38) * env
    pcm[i] = Math.max(-1, Math.min(1, sample)) * 0x7fff
  }
  return writeWav(pcm, rate)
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
    if (!screamUrl) screamUrl = screamWavUrl()
    if (!screamAudio) {
      screamAudio = new Audio(screamUrl)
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
  keepAudioAlive()
  return unlockContext(ctx)
}

/**
 * Incoming Teams chat line. Original CC0 mallet, not a Microsoft recording:
 * two soft strikes a fourth apart (G5, then C6).
 */
export function playNotify(ctx: BaseAudioContext = getAudioContext()) {
  if (ctx instanceof AudioContext && ctx.state === 'suspended')
    void ctx.resume()
  const now = ctx.currentTime
  chatMallet(ctx, now, 783.99, 0.09, 0.24)
  chatMallet(ctx, now + 0.074, 1046.5, 0.1, 0.3)
}

/** Warm wooden strike: fundamental plus a short octave, through a soft lowpass. */
function chatMallet(
  ctx: BaseAudioContext,
  start: number,
  freq: number,
  peak: number,
  decay: number,
) {
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(2100, start)
  filter.Q.setValueAtTime(0.6, start)

  const amp = ctx.createGain()
  const attack = 0.008
  amp.gain.setValueAtTime(0.0001, start)
  amp.gain.linearRampToValueAtTime(peak, start + attack)
  amp.gain.exponentialRampToValueAtTime(
    Math.max(peak * 0.4, 0.0002),
    start + 0.085,
  )
  amp.gain.exponentialRampToValueAtTime(0.0001, start + decay)
  filter.connect(amp)
  amp.connect(ctx.destination)

  const body = ctx.createOscillator()
  body.type = 'sine'
  body.frequency.setValueAtTime(freq * 1.006, start)
  body.frequency.exponentialRampToValueAtTime(freq, start + 0.03)
  body.connect(filter)
  body.start(start)
  body.stop(start + decay + 0.02)

  const overtone = ctx.createOscillator()
  const overtoneAmp = ctx.createGain()
  overtone.type = 'sine'
  overtone.frequency.setValueAtTime(freq * 2, start)
  overtoneAmp.gain.setValueAtTime(0.0001, start)
  overtoneAmp.gain.linearRampToValueAtTime(0.48, start + 0.006)
  overtoneAmp.gain.exponentialRampToValueAtTime(0.0001, start + 0.12)
  overtone.connect(overtoneAmp)
  overtoneAmp.connect(filter)
  overtone.start(start)
  overtone.stop(start + 0.14)
}

export function playCrack() {
  const ctx = getAudioContext()
  const now = ctx.currentTime

  const thud = ctx.createOscillator()
  const thudGain = envGain(ctx, now, 0.45, 0.35)
  thud.type = 'sine'
  thud.frequency.setValueAtTime(190, now)
  thud.frequency.exponentialRampToValueAtTime(42, now + 0.28)
  thud.connect(thudGain)
  thudGain.connect(ctx.destination)
  thud.start(now)
  thud.stop(now + 0.36)

  const noise = ctx.createBufferSource()
  noise.buffer = noiseBuffer(ctx, 0.45)
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 1600
  filter.Q.value = 0.6
  const noiseGain = envGain(ctx, now, 0.55, 0.32)
  noise.connect(filter)
  filter.connect(noiseGain)
  noiseGain.connect(ctx.destination)
  noise.start(now)

  for (let i = 0; i < 6; i++) {
    const start = now + 0.03 + Math.random() * 0.22
    const ping = ctx.createOscillator()
    const pingGain = envGain(ctx, start, 0.08, 0.14)
    ping.type = 'sine'
    ping.frequency.value = 1600 + Math.random() * 2800
    ping.connect(pingGain)
    pingGain.connect(ctx.destination)
    ping.start(start)
    ping.stop(start + 0.15)
  }
}

export function playShatter() {
  const ctx = getAudioContext()
  const now = ctx.currentTime

  const boom = ctx.createOscillator()
  const boomGain = envGain(ctx, now, 0.55, 0.55)
  boom.type = 'triangle'
  boom.frequency.setValueAtTime(120, now)
  boom.frequency.exponentialRampToValueAtTime(28, now + 0.45)
  boom.connect(boomGain)
  boomGain.connect(ctx.destination)
  boom.start(now)
  boom.stop(now + 0.5)

  const noise = ctx.createBufferSource()
  noise.buffer = noiseBuffer(ctx, 0.7)
  const filter = ctx.createBiquadFilter()
  filter.type = 'highpass'
  filter.frequency.value = 500
  const noiseGain = envGain(ctx, now, 0.4, 0.55)
  noise.connect(filter)
  filter.connect(noiseGain)
  noiseGain.connect(ctx.destination)
  noise.start(now)

  for (let i = 0; i < 10; i++) {
    const start = now + Math.random() * 0.35
    const ping = ctx.createOscillator()
    const pingGain = envGain(ctx, start, 0.06, 0.18)
    ping.type = 'sine'
    ping.frequency.value = 900 + Math.random() * 3200
    ping.connect(pingGain)
    pingGain.connect(ctx.destination)
    ping.start(start)
    ping.stop(start + 0.2)
  }
}

function screamGraph(ctx: AudioContext, peak: number) {
  const now = ctx.currentTime
  const yell = ctx.createOscillator()
  const yellGain = envGain(ctx, now, peak * 0.35, 0.7)
  yell.type = 'sawtooth'
  yell.frequency.setValueAtTime(520, now)
  yell.frequency.linearRampToValueAtTime(880, now + 0.12)
  yell.frequency.exponentialRampToValueAtTime(180, now + 0.65)
  yell.connect(yellGain)
  yellGain.connect(ctx.destination)
  yell.start(now)
  yell.stop(now + 0.7)

  const noise = ctx.createBufferSource()
  noise.buffer = noiseBuffer(ctx, 0.45)
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.value = 1400
  const noiseGain = envGain(ctx, now, peak * 0.2, 0.4)
  noise.connect(filter)
  filter.connect(noiseGain)
  noiseGain.connect(ctx.destination)
  noise.start(now)

  const horn = ctx.createOscillator()
  const hornGain = envGain(ctx, now + 0.05, peak * 0.28, 0.45)
  horn.type = 'square'
  horn.frequency.setValueAtTime(440, now + 0.05)
  horn.frequency.setValueAtTime(554, now + 0.22)
  horn.connect(hornGain)
  hornGain.connect(ctx.destination)
  horn.start(now + 0.05)
  horn.stop(now + 0.55)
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
 * Play the yell now. A running context uses the synth. Otherwise the
 * primed audio element plays, which is what Android allows inside a tap.
 * `force` starts another attempt when the visibility handler was blocked.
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
      screamGraph(ctx, peak)
      screamSent = true
      return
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

/** Cartoon yell plus a short air horn. Volume is 0–1. */
export function playScream(volume: number) {
  playScreamNow(volume)
}

export function playBsod() {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  const osc = ctx.createOscillator()
  const gain = envGain(ctx, now, 0.2, 0.6)
  osc.type = 'sawtooth'
  osc.frequency.setValueAtTime(110, now)
  osc.frequency.exponentialRampToValueAtTime(55, now + 0.5)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(now)
  osc.stop(now + 0.55)
}

/** Soft bubbling loop for the melt effect. Returns a stop function. */
export function startMeltSound(): () => void {
  const ctx = getAudioContext()
  const source = ctx.createBufferSource()
  source.buffer = noiseBuffer(ctx, 2)
  source.loop = true
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(280, ctx.currentTime)
  filter.frequency.linearRampToValueAtTime(140, ctx.currentTime + 4)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, ctx.currentTime)
  gain.gain.exponentialRampToValueAtTime(0.18, ctx.currentTime + 0.2)
  source.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  source.start()
  let stopped = false
  return () => {
    if (stopped) return
    stopped = true
    const stopAt = ctx.currentTime
    gain.gain.cancelScheduledValues(stopAt)
    gain.gain.setValueAtTime(Math.max(gain.gain.value, 0.0001), stopAt)
    gain.gain.exponentialRampToValueAtTime(0.0001, stopAt + 0.2)
    source.stop(stopAt + 0.22)
  }
}
