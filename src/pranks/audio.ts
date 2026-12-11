let context: AudioContext | null = null

export function getAudioContext(): AudioContext {
  if (!context) context = new AudioContext()
  return context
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

/** Call synchronously inside the Start click so audio is allowed to play. */
export function unlockAudio(): Promise<void> {
  const ctx = getAudioContext()
  const resume = ctx.state === 'suspended' ? ctx.resume() : Promise.resolve()
  const buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
  const source = ctx.createBufferSource()
  source.buffer = buffer
  source.connect(ctx.destination)
  source.start()
  return resume.then(() => undefined)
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

/** Cartoon yell plus a short air horn. Volume is 0–1. */
export function playScream(volume: number) {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  const peak = Math.min(0.9, Math.max(0, volume))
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
