import { useEffect, useRef, useState } from 'react'

import { subscribeCommands } from '../../remote/bus'
import { hejaRemoteActions } from '../../remote/catalog'
import { RemoteEffects } from '../../remote/effects'
import { RemoteOffer } from '../../remote/RemoteOffer'
import { speakSwedish } from '../../remote/sounds'
import { useRemoteHost } from '../../remote/useRemote'
import { unlockAudio } from '../audio'
import { PrankChrome, SetupFrame, usePrankSession } from '../session'
import { triggers } from './triggers'
import type { Sample } from './triggers'

type FrameMessage = {
  type: string
  landmarks?: Sample['pose']
  blend?: Record<string, number>
  face?: boolean
}

export function HejaPrank() {
  const session = usePrankSession()
  const [enabled, setEnabled] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(
      triggers.map((trigger) => [trigger.id, trigger.defaultOn]),
    ),
  )
  const [sensitivity, setSensitivity] = useState(1)
  const [volume, setVolume] = useState(0.8)
  const [live, setLive] = useState(false)
  const [watching, setWatching] = useState(false)
  const [labels, setLabels] = useState<string[]>([])
  const [error, setError] = useState('')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const enabledRef = useRef(enabled)
  const volumeRef = useRef(volume)
  const sensitivityRef = useRef(sensitivity)
  enabledRef.current = enabled
  volumeRef.current = volume
  sensitivityRef.current = sensitivity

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

  async function openCamera() {
    if (streamRef.current) return streamRef.current
    const stream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: true,
    })
    streamRef.current = stream
    if (videoRef.current) {
      videoRef.current.srcObject = stream
      await videoRef.current.play()
    }
    setWatching(true)
    return stream
  }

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
    const stream = streamRef.current
    const video = videoRef.current
    if (!stream || !video) return
    if (video.srcObject !== stream) {
      video.srcObject = stream
      void video.play()
    }
    const audio = new AudioContext()
    const analyser = audio.createAnalyser()
    audio.createMediaStreamSource(stream).connect(analyser)
    if (stream.getVideoTracks().length === 0) return
    const track = stream.getVideoTracks()[0]
    const worker = new Worker(new URL('./detect.worker.ts', import.meta.url), {
      type: 'module',
    })
    const busy = { until: 0 }
    const memory: Record<string, Record<string, number>> = {}
    const cool: Record<string, number> = {}

    const levels = () => {
      const data = new Uint8Array(analyser.fftSize)
      analyser.getByteTimeDomainData(data)
      let peak = 0
      let sum = 0
      for (const value of data) {
        const sample = (value - 128) / 128
        peak = Math.max(peak, Math.abs(sample))
        sum += sample * sample
      }
      return { peak, rms: Math.sqrt(sum / data.length) }
    }

    worker.onmessage = (event: MessageEvent<FrameMessage>) => {
      if (event.data.type !== 'result') return
      const level = levels()
      const sample: Sample = {
        pose: event.data.landmarks ?? null,
        blend: event.data.blend ?? {},
        face: Boolean(event.data.face),
        peak: level.peak,
        rms: level.rms,
        now: performance.now(),
      }
      const holding: string[] = []
      for (const trigger of triggers) {
        if (!enabledRef.current[trigger.id]) continue
        const bag = memory[trigger.id] ?? {}
        memory[trigger.id] = bag
        const result = trigger.step(sample, bag, sensitivityRef.current)
        if (result.holding) holding.push(trigger.label)
        if (
          !result.fire ||
          sample.now < busy.until ||
          sample.now < (cool[trigger.id] ?? 0)
        )
          continue
        const wait =
          trigger.cooldown[0] +
          Math.random() * (trigger.cooldown[1] - trigger.cooldown[0])
        cool[trigger.id] = sample.now + wait
        busy.until = sample.now + 2200
        playTrigger(trigger.sounds, trigger.speech, volumeRef.current)
        break
      }
      setLabels(holding)
    }
    worker.postMessage({
      type: 'init',
      wasm: `${location.origin}/mediapipe`,
      pose: `${location.origin}/models/pose_landmarker_lite.task`,
      face: `${location.origin}/models/face_landmarker.task`,
    })
    const stop = readFrames(track, video, (bitmap) => {
      worker.postMessage({ type: 'frame', bitmap, ts: performance.now() }, [
        bitmap,
      ])
    })
    return () => {
      stop()
      worker.terminate()
      void audio.close()
    }
  }, [watching, live])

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

  return (
    <>
      <RemoteEffects live={live} />
      {live ? (
        <main className="min-h-screen bg-black">
          <video ref={videoRef} muted playsInline className="hidden" />
        </main>
      ) : (
        <SetupFrame
          title="Hejaklacken"
          canStart
          onReset={() => {
            setEnabled(
              Object.fromEntries(
                triggers.map((trigger) => [trigger.id, trigger.defaultOn]),
              ),
            )
            setSensitivity(1)
            setVolume(0.8)
            setError('')
            remote.setEnabled(false)
          }}
          aside={
            <>
              <video
                ref={videoRef}
                muted
                playsInline
                className="h-52 w-full rounded-2xl bg-black object-cover"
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
            void unlockAudio()
            void openCamera()
              .then(() => setLive(true))
              .catch(() => setError('Kameran gick inte att öppna.'))
          }}
        >
          <button
            type="button"
            className="rounded-full bg-paper px-4 py-2 text-sm font-medium text-ink"
            onClick={() => {
              void unlockAudio()
              void openCamera().catch(() =>
                setError('Kameran gick inte att öppna.'),
              )
            }}
          >
            Visa kameran
          </button>
          <div className="grid gap-2 text-sm">
            {triggers.map((trigger) => (
              <label key={trigger.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={enabled[trigger.id]}
                  onChange={(event) =>
                    setEnabled((current) => ({
                      ...current,
                      [trigger.id]: event.target.checked,
                    }))
                  }
                />
                {trigger.label}
                {labels.includes(trigger.label) ? (
                  <span className="text-amber">nu</span>
                ) : null}
              </label>
            ))}
          </div>
          <label className="grid gap-1 text-sm">
            Känslighet
            <input
              type="range"
              min={0.6}
              max={1.6}
              step={0.1}
              value={sensitivity}
              onChange={(event) => setSensitivity(Number(event.target.value))}
            />
          </label>
          <label className="grid gap-1 text-sm">
            Volym
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={volume}
              onChange={(event) => setVolume(Number(event.target.value))}
            />
          </label>
          <button
            type="button"
            className="rounded-full bg-paper px-4 py-2 text-sm font-medium text-ink"
            onClick={() => {
              void unlockAudio()
              playClip('applause-1', volume)
            }}
          >
            Test ljud
          </button>
          {error ? <p className="text-sm text-coral">{error}</p> : null}
        </SetupFrame>
      )}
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

function playClip(name: string, volume: number) {
  const audio = new Audio(`/sounds/hejaklacken/${name}.wav`)
  audio.volume = volume
  void audio.play()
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

function readFrames(
  track: MediaStreamTrack,
  video: HTMLVideoElement,
  push: (bitmap: ImageBitmap) => void,
) {
  const ticks = () => {
    const bag = window as Window & { __hejaTicks?: number }
    bag.__hejaTicks = (bag.__hejaTicks ?? 0) + 1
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
    const reader = new Processor({ track }).readable.getReader()
    let stopped = false
    let last = 0
    const pump = async () => {
      while (!stopped) {
        const next = await reader.read()
        if (next.done) break
        const now = performance.now()
        if (now - last < 200) {
          next.value.close()
          continue
        }
        last = now
        ticks()
        const bitmap = await createImageBitmap(next.value)
        next.value.close()
        push(bitmap)
      }
    }
    void pump()
    return () => {
      stopped = true
      void reader.cancel()
    }
  }
  const canvas = document.createElement('canvas')
  const timer = window.setInterval(() => {
    if (!video.videoWidth) return
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    canvas.getContext('2d')?.drawImage(video, 0, 0)
    ticks()
    void createImageBitmap(canvas).then(push)
  }, 220)
  return () => window.clearInterval(timer)
}
