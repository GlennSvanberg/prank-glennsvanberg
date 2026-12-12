import { mkdirSync } from 'node:fs'
import { spawnSync } from 'node:child_process'

/**
 * Original Teams-style chat ping. Not a Microsoft recording.
 * A4 then C#5, soft wooden bar, about half a second.
 */
const rate = 44100
const seconds = 0.56
const length = Math.floor(rate * seconds)
const mono = new Float64Array(length)

function addNote(freq, startSec, amp) {
  const start = Math.floor(startSec * rate)
  const noteLength = Math.floor(0.44 * rate)
  for (let i = 0; i < noteLength; i++) {
    const index = start + i
    if (index >= mono.length) break
    const t = i / rate
    const attack = 0.026
    const rise = t < attack ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attack) : 1
    const body = Math.exp(-t / 0.15)
    const settled = freq * (1 + 0.005 * Math.exp(-t / 0.03))
    const phase = 2 * Math.PI * settled * t
    const fundamental = Math.sin(phase)
    const second = Math.sin(phase * 2) * Math.exp(-t / 0.05) * 0.1
    const third = Math.sin(phase * 3) * Math.exp(-t / 0.028) * 0.03
    const sub = Math.sin(phase * 0.5) * Math.exp(-t / 0.11) * 0.16
    const tap =
      t < 0.014
        ? Math.sin(phase * 1.5) * (1 - t / 0.014) * (1 - t / 0.014) * 0.07
        : 0
    const raw = (fundamental + second + third + sub + tap) * rise * body * amp
    mono[index] += Math.tanh(raw * 1.2)
  }
}

addNote(440, 0, 0.72)
addNote(554.37, 0.155, 0.78)

const fade = Math.floor(rate * 0.018)
for (let i = 0; i < fade; i++) {
  const gain = i / fade
  mono[i] *= gain
  mono[mono.length - 1 - i] *= gain
}

let peak = 0
for (let i = 0; i < mono.length; i++) peak = Math.max(peak, Math.abs(mono[i]))
const target = 0.89
const gain = peak > 0 ? target / peak : 1

const pcm = Buffer.alloc(mono.length * 2 * 2)
for (let i = 0; i < mono.length; i++) {
  const sample = Math.max(-1, Math.min(1, mono[i] * gain))
  const value = (sample * 32767) | 0
  pcm.writeInt16LE(value, i * 4)
  pcm.writeInt16LE(value, i * 4 + 2)
}

mkdirSync('public/sounds', { recursive: true })

const encoded = spawnSync(
  'ffmpeg',
  [
    '-y',
    '-f',
    's16le',
    '-ar',
    String(rate),
    '-ac',
    '2',
    '-i',
    'pipe:0',
    '-codec:a',
    'libmp3lame',
    '-ar',
    '44100',
    '-q:a',
    '2',
    'public/sounds/notify.mp3',
  ],
  { input: pcm },
)

if (encoded.status !== 0) {
  process.stderr.write(encoded.stderr)
  process.exit(encoded.status ?? 1)
}
