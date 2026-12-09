import { getAudioContext } from '../pranks/audio'

/**
 * Every clip here is synthesized in this file. Nothing is sampled from
 * Windows, Teams, or anyone else's recording. Treat the synthesis as CC0.
 */

export const soundboard = [
  { id: 'fart-1', label: 'Fis' },
  { id: 'fart-2', label: 'Fis till' },
  { id: 'fart-3', label: 'Lång fis' },
  { id: 'burp', label: 'Rap' },
  { id: 'yawn', label: 'Gäsp' },
  { id: 'laugh', label: 'Skratt' },
  { id: 'applause', label: 'Applåd' },
  { id: 'nej', label: 'Nej nej nej' },
  { id: 'cat', label: 'Katt' },
  { id: 'phone', label: 'Telefon' },
  { id: 'ding', label: 'Fel-ding' },
  { id: 'usb-in', label: 'USB in' },
  { id: 'usb-out', label: 'USB ut' },
  { id: 'teams', label: 'Ringning' },
] as const

export type SoundId = (typeof soundboard)[number]['id']

let keeper: OscillatorNode | null = null

/** A near-silent tone so Chrome keeps the unlocked audio graph alive in a background tab. */
export function keepAudioAlive() {
  const ctx = getAudioContext()
  if (keeper) return
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.frequency.value = 18
  gain.gain.value = 0.0008
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start()
  keeper = osc
}

function env(ctx: AudioContext, start: number, peak: number, seconds: number) {
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(peak, start)
  gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds)
  return gain
}

function tone(
  ctx: AudioContext,
  start: number,
  freq: number,
  seconds: number,
  peak: number,
  type: OscillatorType = 'sine',
) {
  const osc = ctx.createOscillator()
  const gain = env(ctx, start, peak, seconds)
  osc.type = type
  osc.frequency.setValueAtTime(freq, start)
  osc.connect(gain)
  gain.connect(ctx.destination)
  osc.start(start)
  osc.stop(start + seconds + 0.02)
  return osc
}

function noise(ctx: AudioContext, seconds: number) {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < length; i++) data[i] = Math.random() * 2 - 1
  const source = ctx.createBufferSource()
  source.buffer = buffer
  return source
}

function fart(seed: number, seconds: number) {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  const src = noise(ctx, seconds)
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.setValueAtTime(180 + seed * 40, now)
  filter.frequency.exponentialRampToValueAtTime(70, now + seconds)
  const gain = env(ctx, now, 0.45, seconds)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  src.start(now)
  src.stop(now + seconds)
  const osc = tone(ctx, now, 90 + seed * 15, seconds, 0.2, 'sawtooth')
  osc.frequency.exponentialRampToValueAtTime(45, now + seconds)
}

function burp() {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  const src = noise(ctx, 0.45)
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(280, now)
  filter.frequency.linearRampToValueAtTime(140, now + 0.4)
  filter.Q.value = 4
  const gain = env(ctx, now, 0.5, 0.45)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  src.start(now)
  tone(ctx, now, 160, 0.4, 0.15, 'triangle').frequency.linearRampToValueAtTime(90, now + 0.4)
}

function yawn() {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  const osc = tone(ctx, now, 220, 1.3, 0.2, 'triangle')
  osc.frequency.exponentialRampToValueAtTime(80, now + 1.2)
  const src = noise(ctx, 1.3)
  const filter = ctx.createBiquadFilter()
  filter.type = 'lowpass'
  filter.frequency.value = 500
  const gain = env(ctx, now, 0.12, 1.3)
  src.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  src.start(now)
}

function laugh() {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  for (let i = 0; i < 6; i++) {
    const start = now + i * 0.16
    const src = noise(ctx, 0.12)
    const filter = ctx.createBiquadFilter()
    filter.type = 'bandpass'
    filter.frequency.value = 900 + (i % 2) * 400
    const gain = env(ctx, start, 0.28, 0.1)
    src.connect(filter)
    filter.connect(gain)
    gain.connect(ctx.destination)
    src.start(start)
  }
}

function applause() {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  const src = noise(ctx, 1.4)
  const filter = ctx.createBiquadFilter()
  filter.type = 'highpass'
  filter.frequency.value = 800
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0.0001, now)
  for (let i = 0; i < 18; i++) {
    const t = now + i * 0.07
    gain.gain.linearRampToValueAtTime(0.35, t)
    gain.gain.linearRampToValueAtTime(0.02, t + 0.05)
  }
  src.connect(filter)
  filter.connect(gain)
  gain.connect(ctx.destination)
  src.start(now)
  src.stop(now + 1.4)
}

function nej() {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  const osc = tone(ctx, now, 520, 0.9, 0.12, 'sine')
  osc.frequency.linearRampToValueAtTime(340, now + 0.9)
  const utter = new SpeechSynthesisUtterance('nej, nej, nej')
  utter.lang = 'sv-SE'
  utter.rate = 0.9
  utter.pitch = 1.3
  const voice = speechSynthesis.getVoices().find((item) => item.lang.startsWith('sv'))
  if (voice) utter.voice = voice
  speechSynthesis.speak(utter)
}

function cat() {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  const osc = tone(ctx, now, 700, 0.55, 0.2, 'sine')
  osc.frequency.setValueAtTime(500, now)
  osc.frequency.linearRampToValueAtTime(900, now + 0.18)
  osc.frequency.linearRampToValueAtTime(420, now + 0.5)
}

function phone() {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  for (let i = 0; i < 3; i++) {
    const start = now + i * 0.7
    tone(ctx, start, 440, 0.35, 0.12)
    tone(ctx, start, 480, 0.35, 0.1)
  }
}

function ding() {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  tone(ctx, now, 740, 0.35, 0.18)
  tone(ctx, now, 988, 0.4, 0.12)
  tone(ctx, now + 0.08, 1174, 0.45, 0.08)
}

function usb(connect: boolean) {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  const notes = connect ? [520, 780] : [780, 420]
  notes.forEach((freq, index) => {
    tone(ctx, now + index * 0.09, freq, 0.16, 0.16)
  })
}

function teamsRing() {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  const notes = [659, 784, 880, 784]
  notes.forEach((freq, index) => {
    tone(ctx, now + index * 0.18, freq, 0.16, 0.14, 'triangle')
  })
}

export function playSound(id: string) {
  keepAudioAlive()
  if (id === 'fart-1') fart(1, 0.35)
  else if (id === 'fart-2') fart(3, 0.55)
  else if (id === 'fart-3') fart(2, 1.1)
  else if (id === 'burp') burp()
  else if (id === 'yawn') yawn()
  else if (id === 'laugh') laugh()
  else if (id === 'applause') applause()
  else if (id === 'nej') nej()
  else if (id === 'cat') cat()
  else if (id === 'phone') phone()
  else if (id === 'ding') ding()
  else if (id === 'usb-in') usb(true)
  else if (id === 'usb-out') usb(false)
  else if (id === 'teams') teamsRing()
}

export function playKeyClick() {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  tone(ctx, now, 1800, 0.03, 0.05, 'square')
}

export function playBuzz() {
  const ctx = getAudioContext()
  const now = ctx.currentTime
  const osc = tone(ctx, now, 180, 0.45, 0.08, 'sawtooth')
  osc.frequency.linearRampToValueAtTime(90, now + 0.45)
}

export function speakSwedish(text: string) {
  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = 'sv-SE'
  const voice = speechSynthesis.getVoices().find((item) => item.lang.startsWith('sv'))
  if (voice) utter.voice = voice
  speechSynthesis.speak(utter)
}
