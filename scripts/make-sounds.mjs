import { writeFileSync, mkdirSync } from 'node:fs'

const dir = 'public/sounds/hejaklacken'
mkdirSync(dir, { recursive: true })

function wav(samples, rate = 22050) {
  const data = Buffer.alloc(samples.length * 2)
  for (let i = 0; i < samples.length; i++) {
    const s = Math.max(-1, Math.min(1, samples[i]))
    data.writeInt16LE((s * 32767) | 0, i * 2)
  }
  const header = Buffer.alloc(44)
  header.write('RIFF', 0)
  header.writeUInt32LE(36 + data.length, 4)
  header.write('WAVE', 8)
  header.write('fmt ', 12)
  header.writeUInt32LE(16, 16)
  header.writeUInt16LE(1, 20)
  header.writeUInt16LE(1, 22)
  header.writeUInt32LE(rate, 24)
  header.writeUInt32LE(rate * 2, 28)
  header.writeUInt16LE(2, 32)
  header.writeUInt16LE(16, 34)
  header.write('data', 36)
  header.writeUInt32LE(data.length, 40)
  return Buffer.concat([header, data])
}

function rng(seed) {
  let s = seed
  return () => {
    s = (s * 16807) % 2147483647
    return (s - 1) / 2147483646
  }
}

function noise(n, seed) {
  const r = rng(seed)
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) out[i] = r() * 2 - 1
  return out
}

const rate = 22050

function save(name, samples) {
  writeFileSync(`${dir}/${name}.wav`, wav(samples, rate))
}

function applause(seed, seconds) {
  const n = Math.floor(rate * seconds)
  const src = noise(n, seed)
  const out = new Float64Array(n)
  const r = rng(seed + 3)
  let env = 0
  for (let i = 0; i < n; i++) {
    if (r() < 0.04) env = 0.4 + r() * 0.6
    env *= 0.992
    out[i] = src[i] * env * 0.7
  }
  return out
}

function cheer(seed) {
  const n = Math.floor(rate * 1.4)
  const src = noise(n, seed)
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const env = Math.sin(Math.PI * Math.min(1, t / 1.4)) * 0.5
    const tone = Math.sin(2 * Math.PI * (400 + t * 180) * t) * 0.2
    out[i] = src[i] * env + tone * env
  }
  return out
}

function whistle(seed) {
  const n = Math.floor(rate * 0.7)
  const r = rng(seed)
  const f0 = 900 + r() * 500
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const f = f0 + Math.sin(t * 30) * 80
    const env = Math.min(1, t * 20) * Math.min(1, (0.7 - t) * 8)
    out[i] = Math.sin(2 * Math.PI * f * t) * env * 0.35
  }
  return out
}

function bell(seed) {
  const n = Math.floor(rate * 1.2)
  const f = 600 + (seed % 5) * 40
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const env = Math.exp(-t * 3.2)
    out[i] =
      (Math.sin(2 * Math.PI * f * t) * 0.6 + Math.sin(2 * Math.PI * f * 2.01 * t) * 0.25) *
      env
  }
  return out
}

function aww(seed) {
  const n = Math.floor(rate * 1.1)
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const f = 280 - t * 40 + (seed % 3) * 10
    const env = Math.sin(Math.PI * Math.min(1, t / 1.1)) * 0.4
    out[i] = (Math.sin(2 * Math.PI * f * t) + Math.sin(2 * Math.PI * f * 2 * t) * 0.3) * env
  }
  return out
}

function yawn(seed) {
  const n = Math.floor(rate * 1.3)
  const src = noise(n, seed)
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const f = 180 - t * 50
    const env = Math.sin(Math.PI * Math.min(1, t / 1.3)) * 0.45
    out[i] = Math.sin(2 * Math.PI * f * t) * env * 0.5 + src[i] * env * 0.15
  }
  return out
}

function laugh(seed) {
  const n = Math.floor(rate * 1.2)
  const src = noise(n, seed)
  const out = new Float64Array(n)
  const r = rng(seed)
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const pulse = Math.max(0, Math.sin(t * (14 + r() * 0) * Math.PI * 2))
    out[i] = src[i] * pulse * 0.45
  }
  return out
}

function fanfare(seed) {
  const notes = [523, 659, 784, 1046]
  const n = Math.floor(rate * 1.2)
  const out = new Float64Array(n)
  for (let i = 0; i < n; i++) {
    const t = i / rate
    const idx = Math.min(notes.length - 1, Math.floor(t / 0.28))
    const f = notes[idx] * (seed % 2 === 0 ? 1 : 0.5)
    const local = t - idx * 0.28
    const env = Math.exp(-local * 4) * 0.35
    out[i] = Math.sin(2 * Math.PI * f * t) * env
  }
  return out
}

function knock(seed) {
  const n = Math.floor(rate * 0.6)
  const out = new Float64Array(n)
  const hits = [0.02, 0.22]
  for (const hit of hits) {
    for (let i = 0; i < n; i++) {
      const t = i / rate - hit
      if (t < 0 || t > 0.12) continue
      const f = 90 + (seed % 4) * 8
      out[i] += Math.sin(2 * Math.PI * f * t) * Math.exp(-t * 28) * 0.8
    }
  }
  return out
}

save('applause-1', applause(11, 1.3))
save('applause-2', applause(29, 1.5))
save('applause-3', applause(47, 1.1))
save('cheer-1', cheer(13))
save('cheer-2', cheer(31))
save('whistle-1', whistle(17))
save('whistle-2', whistle(41))
save('bell-1', bell(2))
save('bell-2', bell(7))
save('aww-1', aww(5))
save('aww-2', aww(19))
save('yawn-1', yawn(8))
save('yawn-2', yawn(23))
save('laugh-1', laugh(3))
save('laugh-2', laugh(37))
save('fanfare-1', fanfare(2))
save('fanfare-2', fanfare(9))
save('knock-1', knock(4))
save('knock-2', knock(15))
console.log('sounds ok')
