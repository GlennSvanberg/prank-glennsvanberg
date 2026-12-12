import { useEffect, useRef, useState } from 'react'

import { subscribeCommands } from '../../remote/bus'
import { hejaRemoteActions } from '../../remote/catalog'
import { RemoteEffects } from '../../remote/effects'
import { RemoteOffer } from '../../remote/RemoteOffer'
import { speakSwedish } from '../../remote/sounds'
import { useRemoteHost } from '../../remote/useRemote'
import { getAudioContext, unlockAudio } from '../audio'
import { playSample, preloadSample } from '../samples'
import { PrankChrome, SetupFrame, usePrankSession } from '../session'
import { HejaCamera, HejaGestures } from './preview'
import { triggers } from './triggers'
import type { Sample, Trigger } from './triggers'

type CameraState =
  | { state: 'idle' }
  | { state: 'opening' }
  | { state: 'live'; mic: boolean }
  | { state: 'error'; message: string }

type ModelState =
  | { state: 'loading' }
  | { state: 'ready' }
  | { state: 'error'; message: string }

type FrameMessage = {
  type: string
  message?: string
  landmarks?: Sample['pose']
  blend?: Record<string, number>
  face?: boolean
  pose?: boolean
}

const defaultEnabled = () =>
  Object.fromEntries(triggers.map((trigger) => [trigger.id, trigger.defaultOn]))

export function HejaPrank() {
  const session = usePrankSession()
  const [enabled, setEnabled] =
    useState<Record<string, boolean>>(defaultEnabled)
  const [sensitivity, setSensitivity] = useState(1)
  const [volume, setVolume] = useState(0.8)
  const [testSound, setTestSound] = useState(true)
  const [live, setLive] = useState(false)
  const [camera, setCamera] = useState<CameraState>({ state: 'idle' })
  const [model, setModel] = useState<ModelState>({ state: 'loading' })
  const [detectError, setDetectError] = useState('')
  const [poseOn, setPoseOn] = useState(false)
  const [faceOn, setFaceOn] = useState(false)
  const [levels, setLevels] = useState<Record<string, number>>({})
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const workerRef = useRef<Worker | null>(null)
  const enabledRef = useRef(enabled)
  const volumeRef = useRef(volume)
  const sensitivityRef = useRef(sensitivity)
  const testSoundRef = useRef(testSound)
  const liveRef = useRef(live)
  const readyRef = useRef(false)
  const audioLevels = useRef<{ peak: number; rms: number } | null>(null)
  enabledRef.current = enabled
  volumeRef.current = volume
  sensitivityRef.current = sensitivity
  testSoundRef.current = testSound
  liveRef.current = live

  const actions = hejaRemoteActions.map((action) => {
    if (!action.id.startsWith('trigger:')) return action
    return { ...action, value: enabled[action.id.slice(8)] ?? false }
  })
  const remote = useRemoteHost({
    prank: 'hejaklacken',
    name: 'Hejaklacken',
    actions,
    onExit: () => {
      streamRef.current?.getTracks().forEach((track) => track.stop())
      session.exit()
    },
  })

  useEffect(() => {
    const worker = new Worker(new URL('./detect.worker.ts', import.meta.url), {
      type: 'module',
    })
    workerRef.current = worker
    const memory: Record<string, Record<string, number>> = {}
    const cool: Record<string, number> = {}
    const busy = { until: 0 }
    worker.onerror = () => {
      readyRef.current = false
      setModel({ state: 'error', message: 'Detektorn kraschade.' })
    }
    worker.onmessage = (event: MessageEvent<FrameMessage>) => {
      if (event.data.type === 'ready') {
        readyRef.current = true
        setModel({ state: 'ready' })
        setDetectError('')
        return
      }
      if (event.data.type === 'fail') {
        readyRef.current = false
        setModel({
          state: 'error',
          message: event.data.message || 'Modellerna gick inte att ladda.',
        })
        return
      }
      if (event.data.type === 'detect-error') {
        setDetectError(event.data.message || 'Detekteringen stannade.')
        return
      }
      if (event.data.type !== 'result') return
      setDetectError('')
      setPoseOn(Boolean(event.data.pose))
      setFaceOn(Boolean(event.data.face))
      const level = audioLevels.current ?? { peak: 0, rms: 1 }
      const sample: Sample = {
        pose: event.data.landmarks ?? null,
        blend: event.data.blend ?? {},
        face: Boolean(event.data.face),
        peak: level.peak,
        rms: level.rms,
        now: performance.now(),
      }
      const nextLevels: Record<string, number> = {}
      let fired: Trigger | null = null
      for (const trigger of triggers) {
        const bag = memory[trigger.id] ?? {}
        memory[trigger.id] = bag
        const result = trigger.step(sample, bag, sensitivityRef.current)
        nextLevels[trigger.id] = result.level
        const armed = liveRef.current || testSoundRef.current
        if (
          fired ||
          !armed ||
          !enabledRef.current[trigger.id] ||
          !result.fire ||
          sample.now < busy.until ||
          sample.now < (cool[trigger.id] ?? 0)
        ) {
          continue
        }
        fired = trigger
      }
      if (fired) {
        const wait =
          fired.cooldown[0] +
          Math.random() * (fired.cooldown[1] - fired.cooldown[0])
        cool[fired.id] = sample.now + wait
        busy.until = sample.now + 2200
        playTrigger(fired.sounds, fired.speech, volumeRef.current)
      }
      setLevels(nextLevels)
    }
    worker.postMessage({
      type: 'init',
      wasm: `${location.origin}/mediapipe`,
      pose: `${location.origin}/models/pose_landmarker_lite.task`,
      face: `${location.origin}/models/face_landmarker.task`,
    })
    return () => {
      worker.terminate()
      workerRef.current = null
      readyRef.current = false
    }
  }, [])

  useEffect(() => {
    if (model.state !== 'ready' || camera.state !== 'live') return
    const stream = streamRef.current
    const video = videoRef.current
    const worker = workerRef.current
    const track = stream?.getVideoTracks()[0]
    if (!stream || !video || !worker || !track) {
      setDetectError('Kameran har ingen bildspår.')
      return
    }
    const audio = bindAudio(stream, (reading) => {
      audioLevels.current = reading
    })
    const stop = startFrames(
      track,
      video,
      (bitmap) => {
        try {
          worker.postMessage({ type: 'frame', bitmap, ts: performance.now() }, [
            bitmap,
          ])
        } catch (error) {
          bitmap.close()
          setDetectError(
            error instanceof Error
              ? error.message
              : 'Bildrutan gick inte att skicka.',
          )
        }
      },
      (message) => setDetectError(message),
    )
    return () => {
      stop()
      audio.release()
    }
  }, [model.state, camera.state])

  useEffect(() => {
    return () => {
      streamRef.current?.getTracks().forEach((track) => track.stop())
    }
  }, [])

  useEffect(() => {
    if (!live) return
    const previousTitle = document.title
    document.title = 'New Tab'
    const icon = document.querySelector<HTMLLinkElement>('link[rel="icon"]')
    const previousIcon = icon?.href
    if (icon) icon.href = '/blank.svg'
    return () => {
      document.title = previousTitle
      if (icon && previousIcon) icon.href = previousIcon
    }
  }, [live])

  useEffect(() => {
    return subscribeCommands((command) => {
      if (command.id.startsWith('play:')) {
        const group = command.id.slice(5)
        if (group === 'prosit') speakSwedish('Prosit')
        else {
          const match = triggers.find((trigger) =>
            trigger.sounds.some((sound) => sound.startsWith(group)),
          )
          if (match) playTrigger(match.sounds, match.speech, volumeRef.current)
          else playClip(`${group}-1`, volumeRef.current)
        }
      }
      if (command.id.startsWith('trigger:')) {
        const id = command.id.slice(8)
        setEnabled((current) => ({ ...current, [id]: Boolean(command.value) }))
      }
    })
  }, [])

  async function openCamera() {
    setCamera({ state: 'opening' })
    try {
      const existing = streamRef.current
      const { stream, mic } = existing
        ? { stream: existing, mic: existing.getAudioTracks().length > 0 }
        : await requestStream()
      streamRef.current = stream
      const video = videoRef.current
      if (!video) throw new Error('Förhandsvisningen saknas.')
      if (video.srcObject !== stream) video.srcObject = stream
      await video.play()
      setCamera({ state: 'live', mic })
      return stream
    } catch (error) {
      const message = cameraMessage(error)
      setCamera({ state: 'error', message })
      throw error
    }
  }

  function resetSetup() {
    setEnabled(defaultEnabled())
    setSensitivity(1)
    setVolume(0.8)
    setTestSound(true)
    setDetectError('')
    setCamera((current) =>
      current.state === 'error' ? { state: 'idle' } : current,
    )
    remote.setEnabled(false)
  }

  const notes = statusNotes(model, camera, detectError)

  return (
    <>
      <RemoteEffects live={live} />
      <div
        className={live ? 'fixed top-0 -left-[2400px] w-[72rem]' : undefined}
        inert={live}
      >
        <SetupFrame
          title="Hejaklacken"
          canStart={model.state !== 'error'}
          disabledReason={model.state === 'error' ? model.message : undefined}
          onReset={resetSetup}
          aside={
            <>
              <HejaCamera
                videoRef={videoRef}
                cameraLive={camera.state === 'live'}
                opening={camera.state === 'opening'}
                pose={poseOn}
                face={faceOn}
                notes={notes}
                onOpenCamera={() => {
                  armHejaAudio()
                  void openCamera().catch(() => undefined)
                }}
              />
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
            armHejaAudio()
            void openCamera()
              .then(() => setLive(true))
              .catch(() => undefined)
          }}
        >
          <HejaGestures
            triggers={triggers}
            enabled={enabled}
            levels={levels}
            sensitivity={sensitivity}
            volume={volume}
            testSound={testSound}
            onToggle={(id, value) =>
              setEnabled((current) => ({ ...current, [id]: value }))
            }
            onSensitivity={setSensitivity}
            onVolume={setVolume}
            onTestSound={setTestSound}
            onPreviewSound={(trigger) => {
              armHejaAudio()
              playTrigger(trigger.sounds, trigger.speech, volumeRef.current)
            }}
          />
        </SetupFrame>
      </div>
      {live ? <main className="min-h-screen bg-black" /> : null}
      {live ? (
        <PrankChrome
          fullscreen={false}
          showRefull={false}
          onExit={() => {
            streamRef.current?.getTracks().forEach((track) => track.stop())
            session.exit()
          }}
          onRefull={session.enterFullscreen}
        />
      ) : null}
    </>
  )
}

function statusNotes(
  model: ModelState,
  camera: CameraState,
  detectError: string,
) {
  const notes: Array<{ tone: 'muted' | 'bad'; text: string }> = []
  if (model.state === 'loading')
    notes.push({ tone: 'muted', text: 'Laddar modeller…' })
  if (model.state === 'ready' && camera.state === 'idle')
    notes.push({ tone: 'muted', text: 'Modellerna är redo.' })
  if (model.state === 'ready' && camera.state === 'live') {
    notes.push({
      tone: 'muted',
      text: camera.mic
        ? 'Kameran är igång.'
        : 'Kameran är igång. Ingen mikrofon, så hosta och tystnad är av.',
    })
  }
  if (model.state === 'error') notes.push({ tone: 'bad', text: model.message })
  if (camera.state === 'error')
    notes.push({ tone: 'bad', text: camera.message })
  if (detectError) notes.push({ tone: 'bad', text: detectError })
  return notes
}

async function requestStream() {
  const video = {
    facingMode: 'user',
    width: { ideal: 640 },
    height: { ideal: 480 },
  }
  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      video,
      audio: true,
    })
    return { stream, mic: stream.getAudioTracks().length > 0 }
  } catch (error) {
    if (
      error instanceof DOMException &&
      (error.name === 'NotAllowedError' || error.name === 'SecurityError')
    ) {
      throw error
    }
    const stream = await navigator.mediaDevices.getUserMedia({ video })
    return { stream, mic: false }
  }
}

function cameraMessage(error: unknown) {
  if (!(error instanceof DOMException)) return 'Kameran gick inte att öppna.'
  if (error.name === 'NotAllowedError' || error.name === 'SecurityError') {
    return 'Kameran blockerades. Tillåt den i webbläsaren.'
  }
  if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError')
    return 'Ingen kamera hittades.'
  if (error.name === 'NotReadableError')
    return 'Kameran används av något annat.'
  return 'Kameran gick inte att öppna.'
}

function bindAudio(
  stream: MediaStream,
  publish: (levels: { peak: number; rms: number }) => void,
) {
  if (stream.getAudioTracks().length === 0) {
    publish({ peak: 0, rms: 1 })
    return { release() {} }
  }
  const audio = getAudioContext()
  void audio.resume().catch(() => undefined)
  const analyser = audio.createAnalyser()
  let source: MediaStreamAudioSourceNode
  try {
    source = audio.createMediaStreamSource(stream)
    source.connect(analyser)
  } catch {
    publish({ peak: 0, rms: 1 })
    return { release() {} }
  }
  const read = () => {
    if (audio.state !== 'running') {
      publish({ peak: 0, rms: 1 })
      return
    }
    const data = new Uint8Array(analyser.fftSize)
    analyser.getByteTimeDomainData(data)
    let peak = 0
    let sum = 0
    for (const value of data) {
      const sample = (value - 128) / 128
      peak = Math.max(peak, Math.abs(sample))
      sum += sample * sample
    }
    publish({ peak, rms: Math.sqrt(sum / data.length) })
  }
  const timer = window.setInterval(read, 80)
  read()
  return {
    release() {
      window.clearInterval(timer)
      source.disconnect()
    },
  }
}

function armHejaAudio() {
  void unlockAudio()
  for (const name of new Set(triggers.flatMap((trigger) => trigger.sounds)))
    void preloadSample(`/sounds/hejaklacken/${name}.mp3`)
}

function playClip(name: string, volume: number) {
  playSample(`/sounds/hejaklacken/${name}.mp3`, volume)
}

function playTrigger(
  sounds: string[],
  speech: string | undefined,
  volume: number,
) {
  const options = speech ? [...sounds, 'speech'] : sounds
  if (options.length === 0) {
    if (speech) speakSwedish(speech)
    return
  }
  const pick = options[Math.floor(Math.random() * options.length)]
  if (pick === 'speech' && speech) speakSwedish(speech)
  else if (pick) playClip(pick, volume)
}

function startFrames(
  track: MediaStreamTrack | undefined,
  video: HTMLVideoElement,
  push: (bitmap: ImageBitmap) => void,
  fail: (message: string) => void,
) {
  if (!track) {
    fail('Kameran har ingen bildspår.')
    return () => undefined
  }
  let stopped = false
  let last = 0
  let reported = false
  const report = (message: string) => {
    if (stopped || reported) return
    reported = true
    fail(message)
  }
  const send = async (source: CanvasImageSource | VideoFrame) => {
    const now = performance.now()
    if (now - last < 140) {
      if ('close' in source) source.close()
      return
    }
    last = now
    try {
      const bitmap = await createImageBitmap(source)
      if (stopped) {
        bitmap.close()
        return
      }
      push(bitmap)
    } catch (error) {
      report(
        error instanceof Error
          ? error.message
          : 'Bildrutan gick inte att läsa.',
      )
    } finally {
      if ('close' in source) source.close()
    }
  }
  const Processor = (
    window as Window & {
      MediaStreamTrackProcessor?: new (options: {
        track: MediaStreamTrack
      }) => {
        readable: ReadableStream<VideoFrame>
      }
    }
  ).MediaStreamTrackProcessor
  if (Processor) {
    try {
      const reader = new Processor({ track }).readable.getReader()
      const pump = async () => {
        try {
          while (!stopped) {
            const next = await reader.read()
            if (next.done) break
            await send(next.value)
          }
        } catch (error) {
          report(
            error instanceof Error ? error.message : 'Bildströmmen avbröts.',
          )
        }
      }
      void pump()
      return () => {
        stopped = true
        void reader.cancel().catch(() => undefined)
      }
    } catch {
      // The track processor is missing or rejected the track. The canvas path below still reads the video element.
    }
  }
  const canvas = document.createElement('canvas')
  let missingSince = 0
  const timer = window.setInterval(() => {
    if (stopped) return
    if (!video.videoWidth || !video.videoHeight) {
      if (!missingSince) missingSince = performance.now()
      if (performance.now() - missingSince > 2500)
        report('Kameran ger ingen bild.')
      return
    }
    missingSince = 0
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const context = canvas.getContext('2d')
    if (!context) {
      report('Bildytan gick inte att läsa.')
      return
    }
    context.drawImage(video, 0, 0)
    void send(canvas)
  }, 160)
  return () => {
    stopped = true
    window.clearInterval(timer)
  }
}
