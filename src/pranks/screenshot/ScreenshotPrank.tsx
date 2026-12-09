import { useEffect, useRef, useState } from 'react'

import {
  PrankChrome,
  PrankReveal,
  SetupFrame,
  usePrankSession,
} from '../session'
import { drawStill, playScreenEffect } from './effects'
import type { EffectKind } from './effects'

type EffectChoice = EffectKind | 'random'
type RandomMode = 'each' | 'escalate'

const EFFECTS: { id: EffectChoice; name: string; text: string }[] = [
  {
    id: 'melt',
    name: 'Smälter',
    text: 'Pixlarna rinner och droppar nedåt från stället du klickar.',
  },
  {
    id: 'crack',
    name: 'Spricker',
    text: 'Glaset spricker ut från klicket, med ett knak.',
  },
  {
    id: 'explode',
    name: 'Exploderar',
    text: 'Skärmen går i bitar som flyger iväg.',
  },
  {
    id: 'random',
    name: 'Slumpa',
    text: 'Något nytt varje klick, eller en trappa: smälter, spricker, exploderar.',
  },
]

function kindFor(
  choice: EffectChoice,
  mode: RandomMode,
  index: number,
): EffectKind {
  if (choice === 'melt' || choice === 'crack' || choice === 'explode')
    return choice
  if (mode === 'escalate') {
    const order: EffectKind[] = ['melt', 'crack', 'explode']
    return order[Math.min(index, order.length - 1)] ?? 'melt'
  }
  const pool: EffectKind[] = ['melt', 'crack', 'explode']
  return pool[Math.floor(Math.random() * pool.length)] ?? 'melt'
}

export function ScreenshotPrank() {
  const session = usePrankSession(10)
  const [file, setFile] = useState<File | null>(null)
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [choice, setChoice] = useState<EffectChoice>('melt')
  const [randomMode, setRandomMode] = useState<RandomMode>('each')
  const [dragging, setDragging] = useState(false)

  useEffect(() => {
    if (session.phase !== 'setup') return
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (item.type.startsWith('image/')) {
          const pasted = item.getAsFile()
          if (!pasted) continue
          event.preventDefault()
          setFile(pasted)
          return
        }
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [session.phase])

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      setLoadError(null)
      setImage(img)
    }
    img.onerror = () => {
      setImage(null)
      setLoadError('Den bilden gick inte att läsa. Prova en PNG eller JPG.')
    }
    img.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  return (
    <>
      {session.phase === 'setup' ? (
        <SetupFrame
          kicker="Skärmdump"
          title="Låt skrivbordet gå sönder"
          lede="Ta en bild av kollegans riktiga skrivbord och visa den i fullskärm, pixel för pixel. Effekten startar där de klickar."
          delay={session.delay}
          onDelayChange={session.setDelay}
          canStart={Boolean(image)}
          disabledReason={image ? undefined : 'Lägg in en skärmdump först.'}
          onStart={session.start}
        >
          <div
            onDragOver={(event) => {
              event.preventDefault()
              setDragging(true)
            }}
            onDragLeave={() => setDragging(false)}
            onDrop={(event) => {
              event.preventDefault()
              setDragging(false)
              const dropped = event.dataTransfer.files.item(0)
              if (dropped) setFile(dropped)
            }}
            className={`rounded-2xl border border-dashed px-4 py-6 text-center ${
              dragging ? 'border-amber bg-amber/10' : 'border-line'
            }`}
          >
            <p className="font-medium">
              Klistra in med Ctrl+V, eller släpp en bild här.
            </p>
            <p className="mt-2 text-sm text-muted">
              Skärmklipp lägger bilden i urklipp. Win+PrtScn sparar en fil under
              Bilder/Skärmdumpar som du kan välja nedan. Bilden stannar i den
              här fliken.
            </p>
            <label className="mt-4 inline-flex cursor-pointer rounded-full bg-paper px-4 py-2 text-sm font-medium text-ink">
              Välj fil
              <input
                data-testid="screenshot-file"
                className="sr-only"
                type="file"
                accept="image/*"
                onChange={(event) => {
                  const next = event.target.files?.[0]
                  if (next) setFile(next)
                }}
              />
            </label>
            {image ? (
              <img
                alt="Förhandsvisning av skärmdumpen"
                src={image.src}
                className="mx-auto mt-4 max-h-48 rounded-lg border border-line"
              />
            ) : null}
            {loadError ? (
              <p className="mt-3 text-sm text-coral">{loadError}</p>
            ) : null}
          </div>

          <fieldset>
            <legend className="text-sm font-medium">Effekt</legend>
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {EFFECTS.map((effect) => (
                <label
                  key={effect.id}
                  className={`cursor-pointer rounded-2xl border px-4 py-3 ${
                    choice === effect.id
                      ? 'border-amber bg-amber/10'
                      : 'border-line'
                  }`}
                >
                  <input
                    className="sr-only"
                    type="radio"
                    name="effect"
                    value={effect.id}
                    checked={choice === effect.id}
                    onChange={() => setChoice(effect.id)}
                  />
                  <span className="block font-medium">{effect.name}</span>
                  <span className="mt-1 block text-sm text-muted">
                    {effect.text}
                  </span>
                </label>
              ))}
            </div>
            {choice === 'random' ? (
              <div className="mt-3 flex flex-wrap gap-2">
                {(
                  [
                    ['each', 'Slumpa varje klick'],
                    ['escalate', 'Trappa upp'],
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setRandomMode(id)}
                    className={`rounded-full px-3 py-1.5 text-sm ${
                      randomMode === id
                        ? 'bg-amber text-ink'
                        : 'bg-black/30 text-paper'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            ) : null}
          </fieldset>
        </SetupFrame>
      ) : null}

      {session.phase !== 'setup' && image ? (
        <ScreenshotStage
          image={image}
          choice={choice}
          randomMode={randomMode}
          armed={session.phase === 'live'}
          fullscreen={session.fullscreen}
          onRefull={session.enterFullscreen}
          onHome={session.exit}
        />
      ) : null}

      {session.phase !== 'setup' ? (
        <PrankChrome
          phase={session.phase}
          secondsLeft={session.secondsLeft}
          fullscreen={session.fullscreen}
          onExit={session.exit}
          onRefull={session.enterFullscreen}
        />
      ) : null}
    </>
  )
}

function ScreenshotStage({
  image,
  choice,
  randomMode,
  armed,
  fullscreen,
  onRefull,
  onHome,
}: {
  image: HTMLImageElement
  choice: EffectChoice
  randomMode: RandomMode
  armed: boolean
  fullscreen: boolean
  onRefull: () => void
  onHome: () => void
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const sourceRef = useRef<HTMLCanvasElement | null>(null)
  const stopRef = useRef<(() => void) | null>(null)
  const clickIndex = useRef(0)
  const locked = useRef(false)
  const busy = useRef(false)
  const [revealed, setRevealed] = useState(false)
  const dpr = window.devicePixelRatio || 1

  const paintStill = () => {
    const canvas = canvasRef.current
    const source = sourceRef.current
    if (!canvas || !source) return
    drawStill(canvas, source)
  }

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    const source = document.createElement('canvas')
    source.width = canvas.width
    source.height = canvas.height
    const sourceCtx = source.getContext('2d')
    if (!sourceCtx) return
    sourceCtx.drawImage(image, 0, 0)
    sourceRef.current = source
    drawStill(canvas, source)
    return () => stopRef.current?.()
  }, [image])

  const replay = () => {
    stopRef.current?.()
    stopRef.current = null
    busy.current = false
    locked.current = false
    clickIndex.current = 0
    setRevealed(false)
    paintStill()
  }

  return (
    <div
      className="fixed inset-0 z-10 overflow-hidden bg-black"
      style={{ cursor: 'default' }}
    >
      <canvas
        ref={canvasRef}
        data-testid="desktop-canvas"
        style={{
          width: image.naturalWidth / dpr,
          height: image.naturalHeight / dpr,
          display: 'block',
        }}
        onPointerDown={(event) => {
          if (!armed || busy.current || locked.current) {
            if (!fullscreen) onRefull()
            return
          }
          if (!fullscreen) onRefull()
          const canvas = canvasRef.current
          const source = sourceRef.current
          if (!canvas || !source) return
          const rect = canvas.getBoundingClientRect()
          const x = ((event.clientX - rect.left) / rect.width) * canvas.width
          const y = ((event.clientY - rect.top) / rect.height) * canvas.height
          const kind = kindFor(choice, randomMode, clickIndex.current)
          clickIndex.current += 1
          busy.current = true
          stopRef.current = playScreenEffect({
            canvas,
            source,
            kind,
            clickX: x,
            clickY: y,
            onDone: () => {
              busy.current = false
              setRevealed(true)
              const single =
                choice === 'melt' || choice === 'crack' || choice === 'explode'
              if (single || (randomMode === 'escalate' && kind === 'explode')) {
                locked.current = true
              }
            },
          })
        }}
      />
      {revealed ? <PrankReveal onHome={onHome} onAgain={replay} /> : null}
    </div>
  )
}
