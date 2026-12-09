import { playCrack, playShatter, startMeltSound } from '../audio'

export type EffectKind = 'melt' | 'crack' | 'explode'

type Point = { x: number; y: number }

type Crack = { points: Point[]; width: number; delay: number }

function hash(n: number) {
  const x = Math.sin(n * 127.1) * 43758.5453
  return x - Math.floor(x)
}

function buildCracks(x0: number, y0: number, w: number, h: number): Crack[] {
  const cracks: Crack[] = []
  const rays = 8 + Math.floor(Math.random() * 5)

  const branch = (
    x: number,
    y: number,
    angle: number,
    length: number,
    depth: number,
    delay: number,
  ) => {
    const segs = 5 + Math.floor(Math.random() * 5)
    const points: Point[] = [{ x, y }]
    let cx = x
    let cy = y
    let a = angle
    for (let s = 0; s < segs; s++) {
      a += (Math.random() - 0.5) * (depth === 0 ? 0.4 : 0.85)
      const step = length / segs
      cx += Math.cos(a) * step
      cy += Math.sin(a) * step
      points.push({ x: cx, y: cy })
      if (depth < 3 && Math.random() < 0.55 - depth * 0.12) {
        const turn =
          (Math.random() < 0.5 ? 1 : -1) * (0.45 + Math.random() * 0.7)
        branch(
          cx,
          cy,
          a + turn,
          length * (0.42 + Math.random() * 0.25),
          depth + 1,
          delay + 0.06 + Math.random() * 0.1,
        )
      }
    }
    cracks.push({
      points,
      width: Math.max(1.4, 8 - depth * 1.8),
      delay,
    })
  }

  for (let i = 0; i < rays; i++) {
    const angle = (Math.PI * 2 * i) / rays + (Math.random() - 0.5) * 0.45
    const length = Math.max(w, h) * (0.32 + Math.random() * 0.38)
    branch(x0, y0, angle, length, 0, (i % 4) * 0.03)
  }
  return cracks
}

function strokePartial(
  ctx: CanvasRenderingContext2D,
  points: Point[],
  t: number,
  width: number,
) {
  if (points.length < 2 || t <= 0) return
  const total = points.length - 1
  const f = Math.min(total, t * total)
  const last = Math.floor(f)
  const rem = f - last
  ctx.beginPath()
  ctx.moveTo(points[0].x, points[0].y)
  for (let i = 1; i <= last && i < points.length; i++) {
    ctx.lineTo(points[i].x, points[i].y)
  }
  if (last + 1 < points.length) {
    const a = points[last]
    const b = points[last + 1]
    ctx.lineTo(a.x + (b.x - a.x) * rem, a.y + (b.y - a.y) * rem)
  }
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.strokeStyle = 'rgba(255,255,255,0.92)'
  ctx.lineWidth = width * 2.1
  ctx.stroke()
  ctx.strokeStyle = 'rgba(8,12,18,0.88)'
  ctx.lineWidth = Math.max(1, width)
  ctx.stroke()
}

export function drawStill(
  canvas: HTMLCanvasElement,
  source: CanvasImageSource,
) {
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  ctx.clearRect(0, 0, canvas.width, canvas.height)
  ctx.drawImage(source, 0, 0, canvas.width, canvas.height)
}

export function playScreenEffect({
  canvas,
  source,
  kind,
  clickX,
  clickY,
  onDone,
}: {
  canvas: HTMLCanvasElement
  source: CanvasImageSource
  kind: EffectKind
  clickX: number
  clickY: number
  onDone: () => void
}): () => void {
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    onDone()
    return () => undefined
  }
  const w = canvas.width
  const h = canvas.height
  let raf = 0
  let stopped = false
  const finish = (stopSound?: () => void) => {
    if (stopped) return
    stopped = true
    stopSound?.()
    onDone()
  }

  if (kind === 'melt') {
    const columns = Math.min(420, Math.max(140, Math.round(w / 4)))
    const colW = w / columns
    const shifts = new Float32Array(columns)
    const speeds = new Array<number>(columns)
    const clickCol = clickX / w
    for (let i = 0; i < columns; i++) {
      const nx = (i + 0.5) / columns
      const dist = Math.abs(nx - clickCol)
      const local = Math.exp(-dist * dist * 12)
      const n = hash(i + 1)
      speeds[i] = (24 + n * 110) * (0.28 + local * 2.6)
    }
    const stopSound = startMeltSound()
    let last = performance.now()
    const started = last
    const frame = (now: number) => {
      if (stopped) return
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      const elapsed = (now - started) / 1000
      ctx.fillStyle = '#05060a'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < columns; i++) {
        const pulse = 0.62 + 0.38 * Math.sin(elapsed * (1.4 + hash(i + 9)) + i)
        const accel = 1 + (shifts[i] ?? 0) / h
        shifts[i] = (shifts[i] ?? 0) + (speeds[i] ?? 0) * dt * accel * pulse
        const sx = Math.floor(i * colW)
        const ex = i === columns - 1 ? w : Math.floor((i + 1) * colW)
        const sw = Math.max(1, ex - sx)
        const shift = shifts[i] ?? 0
        ctx.drawImage(source, sx, 0, sw, h, sx, shift, sw + 1, h)
      }
      if (elapsed < 5) raf = requestAnimationFrame(frame)
      else finish(stopSound)
    }
    raf = requestAnimationFrame(frame)
    return () => {
      stopped = true
      cancelAnimationFrame(raf)
      stopSound()
    }
  }

  if (kind === 'crack') {
    playCrack()
    const cracks = buildCracks(clickX, clickY, w, h)
    const started = performance.now()
    const frame = (now: number) => {
      if (stopped) return
      const elapsed = (now - started) / 1000
      ctx.drawImage(source, 0, 0, w, h)
      const flash = Math.max(0, 1 - elapsed / 0.22)
      if (flash > 0) {
        const radius = Math.max(w, h) * 0.22
        const gradient = ctx.createRadialGradient(
          clickX,
          clickY,
          0,
          clickX,
          clickY,
          radius,
        )
        gradient.addColorStop(0, `rgba(255,255,255,${0.65 * flash})`)
        gradient.addColorStop(1, 'rgba(255,255,255,0)')
        ctx.fillStyle = gradient
        ctx.fillRect(0, 0, w, h)
      }
      for (const crack of cracks) {
        const t = Math.max(0, Math.min(1, (elapsed - crack.delay) / 0.48))
        strokePartial(ctx, crack.points, t, crack.width)
      }
      if (elapsed < 2.3) raf = requestAnimationFrame(frame)
      else finish()
    }
    raf = requestAnimationFrame(frame)
    return () => {
      stopped = true
      cancelAnimationFrame(raf)
    }
  }

  playShatter()
  const cols = 12
  const rows = 8
  const sw = w / cols
  const sh = h / rows
  const shards: {
    sx: number
    sy: number
    sw: number
    sh: number
    x: number
    y: number
    vx: number
    vy: number
    rot: number
    vr: number
  }[] = []
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const cx = x * sw + sw / 2
      const cy = y * sh + sh / 2
      const dx = cx - clickX
      const dy = cy - clickY
      const dist = Math.max(48, Math.hypot(dx, dy))
      const speed = 320 + Math.random() * 780
      shards.push({
        sx: x * sw,
        sy: y * sh,
        sw,
        sh,
        x: cx,
        y: cy,
        vx: (dx / dist) * speed + (Math.random() - 0.5) * 120,
        vy: (dy / dist) * speed + (Math.random() - 0.5) * 80 - 60,
        rot: (Math.random() - 0.5) * 0.2,
        vr: (Math.random() - 0.5) * 7,
      })
    }
  }
  let last = performance.now()
  const started = last
  const frame = (now: number) => {
    if (stopped) return
    const dt = Math.min(0.033, (now - last) / 1000)
    last = now
    const elapsed = (now - started) / 1000
    ctx.fillStyle = elapsed < 0.07 ? '#f7f8ff' : '#07080d'
    ctx.fillRect(0, 0, w, h)
    for (const shard of shards) {
      shard.vy += 1500 * dt
      shard.x += shard.vx * dt
      shard.y += shard.vy * dt
      shard.rot += shard.vr * dt
      ctx.save()
      ctx.translate(shard.x, shard.y)
      ctx.rotate(shard.rot)
      ctx.drawImage(
        source,
        shard.sx,
        shard.sy,
        shard.sw,
        shard.sh,
        -shard.sw / 2,
        -shard.sh / 2,
        shard.sw,
        shard.sh,
      )
      ctx.restore()
    }
    if (elapsed < 3.8) raf = requestAnimationFrame(frame)
    else finish()
  }
  raf = requestAnimationFrame(frame)
  return () => {
    stopped = true
    cancelAnimationFrame(raf)
  }
}
