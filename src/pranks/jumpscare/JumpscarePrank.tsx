import { useEffect, useRef, useState } from 'react'

import { publishCommand, subscribeCommands } from '../../remote/bus'
import { jumpscareRemoteActions } from '../../remote/catalog'
import { RemoteEffects } from '../../remote/effects'
import { RemoteOffer } from '../../remote/RemoteOffer'
import { useRemoteHost } from '../../remote/useRemote'
import { bindWhenUnheard, playScreamNow, resetScreamPlayback } from '../audio'
import { bindTouchExit, pulseScare } from '../device'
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

export function JumpscarePrank() {
  const screens = useMultiScreen('prank-jumpscare')
  const session = usePrankSession({ beforeExit: () => screens.closeAll() })
  const remote = useRemoteHost({
    prank: 'jumpscare',
    name: 'Jumpscare',
    actions: jumpscareRemoteActions,
    onExit: session.exit,
  })
  const [formKey, setFormKey] = useState(0)
  const [file, setFile] = useState<File | null>(null)
  const [image, setImage] = useState<string | null>(null)
  const [volume, setVolume] = useState(0.8)
  const [trigger, setTrigger] = useState<TriggerChoice>(DEFAULT_TRIGGER)
  const [watch, setWatch] = useState<TriggerWatch>({ mode: 'now' })
  const [covered, setCovered] = useState(false)

  useEffect(() => {
    if (!file) return
    const url = URL.createObjectURL(file)
    setImage(url)
    return () => URL.revokeObjectURL(url)
  }, [file])

  if (screens.role === 'pending') return null

  const liveWatch =
    screens.role === 'secondary'
      ? secondaryWatch(screens.params.get('trigger'))
      : watch
  const liveVolume =
    screens.role === 'secondary'
      ? Number(screens.params.get('volume')) || 0.8
      : volume

  return (
    <>
      <RemoteEffects
        live={session.phase === 'live' || screens.role === 'secondary'}
      />
      {session.phase === 'setup' && screens.role === 'primary' ? (
        <SetupFrame
          title="Jumpscare"
          canStart
          onReset={() => {
            setFile(null)
            setImage(null)
            setVolume(0.8)
            setTrigger(DEFAULT_TRIGGER)
            setCovered(false)
            remote.setEnabled(false)
            setFormKey((value) => value + 1)
          }}
          aside={
            <>
              {image ? (
                <img
                  src={image}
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
            const next = beginTrigger(trigger)
            setWatch(next)
            setCovered(next.mode !== 'now')
            session.start()
            void screens.launch('/jumpscare', {
              trigger: trigger.mode,
              minutes: String(trigger.idleMinutes),
              volume: String(volume),
            })
          }}
        >
          <label className="field">
            Egen bild, valfri
            <input
              key={formKey}
              type="file"
              accept="image/*"
              onChange={(event) => {
                const picked = event.target.files?.item(0)
                if (picked) setFile(picked)
              }}
            />
          </label>
          <label className="field">
            Volym {Math.round(volume * 100)}
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
            />
          </label>
          <TriggerFields value={trigger} onChange={setTrigger} />
          <ScreenSetup
            screens={screens}
            path="/jumpscare"
            extra={{
              trigger: trigger.mode,
              minutes: String(trigger.idleMinutes),
              volume: String(volume),
            }}
          />
        </SetupFrame>
      ) : (
        <JumpscareStage
          image={image}
          volume={liveVolume}
          watch={liveWatch}
          screens={screens}
          onExit={session.exit}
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

function JumpscareStage(props: {
  image: string | null
  volume: number
  watch: TriggerWatch
  screens: ReturnType<typeof useMultiScreen>
  onExit: () => void
  onCover?: (covered: boolean) => void
}) {
  const stageRef = useRef<HTMLElement>(null)
  const volumeRef = useRef(props.volume)
  volumeRef.current = props.volume
  const buzzed = useRef(false)
  const buzz = () => {
    if (buzzed.current) return
    buzzed.current = pulseScare()
  }
  const holding = useHolding(props.watch, props.screens, () => {
    playScreamNow(volumeRef.current, true)
    buzz()
  })
  const [phase, setPhase] = useState<'wait' | 'scare' | 'calm'>('wait')

  useEffect(() => {
    if (!holding) props.onCover?.(false)
  }, [holding, props.onCover])
  const [replay, setReplay] = useState(0)
  const [shared, setShared] = useState<string | null>(props.image)

  useEffect(() => setShared(props.image), [props.image])

  useEffect(() => {
    if (!props.image || props.screens.role === 'secondary') return
    const picture = new Image()
    picture.onload = () => {
      const canvas = document.createElement('canvas')
      const scale = Math.min(1, 1280 / picture.naturalWidth)
      canvas.width = Math.max(1, Math.round(picture.naturalWidth * scale))
      canvas.height = Math.max(1, Math.round(picture.naturalHeight * scale))
      canvas
        .getContext('2d')
        ?.drawImage(picture, 0, 0, canvas.width, canvas.height)
      props.screens.post({
        type: 'face',
        url: canvas.toDataURL('image/jpeg', 0.6),
      })
    }
    picture.src = props.image
  }, [props.image, props.screens])

  useEffect(() => {
    return props.screens.subscribe((packet) => {
      if (packet.type === 'face' && typeof packet.url === 'string')
        setShared(packet.url)
      if (packet.type === 'scare') setPhase('scare')
      if (packet.type === 'calm') setPhase('calm')
    })
  }, [props.screens])

  useEffect(() => {
    return subscribeCommands((command) => {
      if (command.id === 'scare') setPhase('scare')
      if (command.id === 'reset') {
        setPhase('wait')
        setReplay((value) => value + 1)
      }
    })
  }, [])

  useEffect(() => {
    if (holding) return
    const delay = props.watch.mode === 'now' ? 400 : 0
    const start = window.setTimeout(() => setPhase('scare'), delay)
    return () => window.clearTimeout(start)
  }, [holding, props.watch.mode, replay])

  useEffect(() => {
    const node = stageRef.current
    if (!node) return
    return bindTouchExit(node, props.onExit)
  }, [props.onExit])

  useEffect(() => {
    buzzed.current = false
    resetScreamPlayback()
  }, [replay])

  useEffect(() => {
    if (phase !== 'scare') return
    if (!buzzed.current) buzzed.current = pulseScare()
    playScreamNow(props.volume)
    const stopRetry = bindWhenUnheard(window, () => {
      playScreamNow(props.volume, true)
      if (!buzzed.current) buzzed.current = pulseScare()
      return navigator.userActivation.isActive
    })
    props.screens.post({ type: 'scare' })
    const calm = window.setTimeout(() => {
      setPhase('calm')
      props.screens.post({ type: 'calm' })
    }, 3000)
    return () => {
      stopRetry()
      window.clearTimeout(calm)
    }
  }, [phase, props.screens, props.volume])

  return (
    <main ref={stageRef} className="jumpscare" data-testid="jumpscare-stage">
      {phase === 'wait' ? (
        shared ? (
          <img src={shared} alt="" className="jumpscare-still" />
        ) : (
          <div className="jumpscare-still" data-testid="trigger-wait" />
        )
      ) : null}
      {phase === 'scare' ? (
        shared ? (
          <img src={shared} alt="" className="jumpscare-hit" />
        ) : (
          <ScreamFace />
        )
      ) : null}
      {phase === 'calm' ? (
        <div className="jumpscare-calm" data-testid="jumpscare-calm">
          {shared ? (
            <img src={shared} alt="" className="jumpscare-still" />
          ) : null}
          <p>😄</p>
        </div>
      ) : null}
    </main>
  )
}

function ScreamFace() {
  return (
    <svg
      className="jumpscare-hit"
      viewBox="0 0 200 200"
      aria-hidden="true"
      data-testid="scream-face"
    >
      <circle cx="100" cy="100" r="92" fill="#ffe08a" />
      <ellipse cx="62" cy="78" rx="18" ry="24" fill="#fff" />
      <ellipse cx="138" cy="78" rx="18" ry="24" fill="#fff" />
      <circle cx="66" cy="82" r="7" fill="#242424" />
      <circle cx="142" cy="82" r="7" fill="#242424" />
      <path
        d="M55 48c8-16 22-16 28 0"
        fill="none"
        stroke="#242424"
        strokeWidth="4"
      />
      <path
        d="M118 48c8-16 22-16 28 0"
        fill="none"
        stroke="#242424"
        strokeWidth="4"
      />
      <ellipse cx="100" cy="138" rx="28" ry="34" fill="#3a1d1d" />
      <ellipse cx="100" cy="146" rx="16" ry="10" fill="#e26a6a" />
    </svg>
  )
}
