import { useEffect, useRef, useState } from 'react'

import { screenshotRemoteActions } from '../../remote/catalog'
import { publishCommand, subscribeCommands } from '../../remote/bus'
import { RemoteEffects } from '../../remote/effects'
import { RemoteOffer } from '../../remote/RemoteOffer'
import { useRemoteHost } from '../../remote/useRemote'
import { useMultiScreen } from '../multiScreen'
import {
  PrankChrome,
  ScreenSetup,
  SetupFrame,
  usePrankSession,
} from '../session'
import {
  beginTrigger,
  DEFAULT_TRIGGER,
  secondaryWatch,
  TriggerFields,
  useHolding,
} from '../trigger'
import type { TriggerChoice, TriggerWatch } from '../trigger'
import { drawStill, playScreenEffect } from './effects'
import type { EffectKind } from './effects'

type EffectChoice = EffectKind | 'random'
type RandomMode = 'each' | 'escalate'

const EFFECTS: { id: EffectChoice; name: string }[] = [
  { id: 'melt', name: 'Smälter' },
  { id: 'crack', name: 'Spricker' },
  { id: 'explode', name: 'Exploderar' },
  { id: 'random', name: 'Slumpa' },
]

function armWatch(choice: TriggerChoice): TriggerWatch {
  if (choice.mode === 'return') return { mode: 'activity' }
  return beginTrigger(choice)
}

function sharedTrigger(choice: TriggerChoice) {
  return choice.mode === 'return' ? 'activity' : choice.mode
}

function kindFor(
  choice: EffectChoice,
  mode: RandomMode,
  index: number,
): EffectKind {
  if (choice !== 'random') return choice
  if (mode === 'escalate') {
    const order: EffectKind[] = ['melt', 'crack', 'explode']
    return order[Math.min(index, order.length - 1)]
  }
  const pool: EffectKind[] = ['melt', 'crack', 'explode']
  return pool[Math.floor(Math.random() * pool.length)]
}

export function ScreenshotPrank() {
  const screens = useMultiScreen('prank-screenshot')
  const session = usePrankSession({ beforeExit: () => screens.closeAll() })
  const remote = useRemoteHost({
    prank: 'skarmdump',
    name: 'Skärmdump',
    actions: screenshotRemoteActions,
    onExit: session.exit,
  })
  const [formKey, setFormKey] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const [image, setImage] = useState<HTMLImageElement | null>(null)
  const [choice, setChoice] = useState<EffectChoice>('melt')
  const [randomMode, setRandomMode] = useState<RandomMode>('each')
  const [dragging, setDragging] = useState(false)
  const [trigger, setTrigger] = useState<TriggerChoice>(DEFAULT_TRIGGER)
  const [watch, setWatch] = useState<TriggerWatch>({ mode: 'now' })
  const [covered, setCovered] = useState(false)

  useEffect(() => {
    if (session.phase !== 'setup') return
    const onPaste = (event: ClipboardEvent) => {
      const items = event.clipboardData?.items
      if (!items) return
      for (const item of items) {
        if (!item.type.startsWith('image/')) continue
        const pasted = item.getAsFile()
        if (!pasted) continue
        event.preventDefault()
        setFile(pasted)
        return
      }
    }
    window.addEventListener('paste', onPaste)
    return () => window.removeEventListener('paste', onPaste)
  }, [session.phase])

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => setImage(img)
    img.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  if (screens.role === 'pending') return null
  if (screens.role === 'secondary') {
    return (
      <ScreenshotStage
        image={null}
        choice="melt"
        randomMode="each"
        screens={screens}
        secondary
        watch={secondaryWatch(screens.params.get('trigger'))}
      />
    )
  }

  return (
    <>
      <RemoteEffects live={session.phase === 'live'} />
      {session.phase === 'setup' ? (
        <SetupFrame
          title="Skärmdump"
          canStart={Boolean(image)}
          disabledReason="Lägg in en skärmdump först."
          onReset={() => {
            setFile(null)
            setImage(null)
            setChoice('melt')
            setRandomMode('each')
            setTrigger(DEFAULT_TRIGGER)
            setCovered(false)
            remote.setEnabled(false)
            setFormKey((value) => value + 1)
          }}
          aside={
            <>
              {image ? (
                <img
                  src={image.src}
                  alt="Förhandsvisning"
                  className="preview-shot"
                />
              ) : null}
              <RemoteOffer
                enabled={remote.enabled}
                onEnabled={remote.setEnabled}
                code={remote.code}
                qr={remote.qr}
                status={remote.status}
              />
            </>
          }
          onStart={() => {
            const next = armWatch(trigger)
            setWatch(next)
            setCovered(next.mode !== 'now')
            session.start()
            void screens.launch('/skarmdump', {
              effect: choice,
              trigger: sharedTrigger(trigger),
              minutes: String(trigger.idleMinutes),
            })
          }}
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
            className={dragging ? 'dropzone is-hot' : 'dropzone'}
          >
            <p>Ctrl+V eller släpp en bild.</p>
            <input
              key={formKey}
              type="file"
              accept="image/*"
              className="mt-3"
              onChange={(event) => {
                const picked = event.target.files?.item(0)
                if (picked) setFile(picked)
              }}
            />
          </div>
          <div className="segs">
            {EFFECTS.map((effect) => (
              <button
                key={effect.id}
                type="button"
                className={choice === effect.id ? 'seg is-on' : 'seg'}
                onClick={() => setChoice(effect.id)}
              >
                {effect.name}
              </button>
            ))}
          </div>
          {choice === 'random' ? (
            <div className="segs">
              <button
                type="button"
                className={randomMode === 'each' ? 'seg is-on' : 'seg'}
                onClick={() => setRandomMode('each')}
              >
                Varje klick
              </button>
              <button
                type="button"
                className={randomMode === 'escalate' ? 'seg is-on' : 'seg'}
                onClick={() => setRandomMode('escalate')}
              >
                Trappa
              </button>
            </div>
          ) : null}
          <TriggerFields
            value={trigger}
            onChange={setTrigger}
            returnTimer={false}
          />
          <ScreenSetup
            screens={screens}
            path="/skarmdump"
            extra={{
              effect: choice,
              trigger: sharedTrigger(trigger),
              minutes: String(trigger.idleMinutes),
            }}
          />
        </SetupFrame>
      ) : (
        <ScreenshotStage
          image={image}
          choice={choice}
          randomMode={randomMode}
          screens={screens}
          watch={watch}
          onCover={setCovered}
        />
      )}
      {session.phase === 'live' && !covered ? (
        <PrankChrome
          fullscreen={session.fullscreen}
          onExit={session.exit}
          onRefull={session.enterFullscreen}
          onReset={() => publishCommand({ type: 'command', id: 'reset' })}
        />
      ) : null}
    </>
  )
}

function ScreenshotStage(props: {
  image: HTMLImageElement | null
  choice: EffectChoice
  randomMode: RandomMode
  screens: ReturnType<typeof useMultiScreen>
  secondary?: boolean
  watch: TriggerWatch
  onCover?: (covered: boolean) => void
}) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const sourceRef = useRef<HTMLCanvasElement | null>(null)
  const started = useRef(performance.now())
  const hits = useRef(0)
  const locked = useRef(false)
  const stop = useRef<() => void>(() => undefined)
  const [src, setSrc] = useState<HTMLImageElement | null>(props.image)
  const holding = useHolding(props.watch, props.screens)
  const auto = useRef(props.watch.mode !== 'now')

  useEffect(() => {
    if (!holding) props.onCover?.(false)
  }, [holding, props.onCover])

  useEffect(() => setSrc(props.image), [props.image])

  useEffect(() => {
    return props.screens.subscribe((packet) => {
      if (packet.type !== 'image' || typeof packet.url !== 'string') return
      const img = new Image()
      img.onload = () => setSrc(img)
      img.src = packet.url
    })
  }, [props.screens])

  useEffect(() => {
    if (!src) return
    const buffer = document.createElement('canvas')
    buffer.width = src.naturalWidth
    buffer.height = src.naturalHeight
    buffer.getContext('2d')?.drawImage(src, 0, 0)
    sourceRef.current = buffer
    const view = canvasRef.current
    if (!view) return
    const dpr = window.devicePixelRatio || 1
    view.width = src.naturalWidth
    view.height = src.naturalHeight
    view.style.width = `${src.naturalWidth / dpr}px`
    view.style.height = `${src.naturalHeight / dpr}px`
    drawStill(view, buffer)
    if (!props.secondary) {
      props.screens.post({
        type: 'image',
        url: buffer.toDataURL('image/jpeg', 0.7),
      })
    }
  }, [src, props.secondary, props.screens])

  function run(kind: EffectKind, x: number, y: number) {
    const canvas = canvasRef.current
    const source = sourceRef.current
    if (!canvas || !source) return
    if (props.choice !== 'random' && locked.current) return
    if (props.choice !== 'random') locked.current = true
    stop.current()
    stop.current = playScreenEffect({
      canvas,
      source,
      kind,
      clickX: x,
      clickY: y,
      onDone: () => undefined,
    })
  }

  function trigger(kind: EffectKind, x: number, y: number) {
    run(kind, x, y)
    props.screens.post({ type: 'effect', kind, x, y })
  }

  useEffect(() => {
    return props.screens.subscribe((packet) => {
      if (packet.type !== 'effect') return
      if (
        packet.kind !== 'melt' &&
        packet.kind !== 'crack' &&
        packet.kind !== 'explode'
      )
        return
      run(packet.kind, Number(packet.x) || 0, Number(packet.y) || 0)
    })
  }, [props.screens])

  useEffect(() => {
    return subscribeCommands((command) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const x = canvas.width / 2
      const y = canvas.height / 2
      if (
        command.id === 'melt' ||
        command.id === 'crack' ||
        command.id === 'explode'
      ) {
        trigger(command.id, x, y)
      } else if (command.id === 'reset') {
        locked.current = false
        const source = sourceRef.current
        if (source) drawStill(canvas, source)
        stop.current()
      }
    })
  }, [])

  useEffect(() => {
    if (holding || !auto.current) return
    const canvas = canvasRef.current
    if (!canvas || !sourceRef.current) return
    auto.current = false
    const kind = kindFor(props.choice, props.randomMode, hits.current)
    hits.current += 1
    trigger(kind, canvas.width / 2, canvas.height / 2)
  }, [holding, src, props.choice, props.randomMode])

  useEffect(() => {
    if (holding && props.watch.mode !== 'now') return
    const go = (x: number, y: number) => {
      if (props.watch.mode !== 'now') return
      if (performance.now() - started.current < 300) return
      const kind = kindFor(props.choice, props.randomMode, hits.current)
      hits.current += 1
      trigger(kind, x, y)
    }
    const onPointer = (event: PointerEvent) => {
      const canvas = canvasRef.current
      if (!canvas) return
      const rect = canvas.getBoundingClientRect()
      const x = ((event.clientX - rect.left) / rect.width) * canvas.width
      const y = ((event.clientY - rect.top) / rect.height) * canvas.height
      go(x, y)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') return
      if (event.ctrlKey && event.shiftKey && event.key === 'Backspace') return
      const canvas = canvasRef.current
      go(canvas ? canvas.width / 2 : 0, canvas ? canvas.height / 2 : 0)
    }
    window.addEventListener('pointerdown', onPointer)
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('pointerdown', onPointer)
      window.removeEventListener('keydown', onKey)
    }
  }, [props.choice, props.randomMode])

  return (
    <main className="min-h-screen bg-black">
      <canvas ref={canvasRef} className="block" />
    </main>
  )
}
