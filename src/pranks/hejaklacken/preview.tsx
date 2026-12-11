import type { RefObject } from 'react'

import type { Trigger, TriggerIcon } from './triggers'

export function HejaCamera({
  videoRef,
  cameraLive,
  opening,
  pose,
  face,
  notes,
  onOpenCamera,
}: {
  videoRef: RefObject<HTMLVideoElement | null>
  cameraLive: boolean
  opening: boolean
  pose: boolean
  face: boolean
  notes: Array<{ tone: 'muted' | 'bad'; text: string }>
  onOpenCamera: () => void
}) {
  return (
    <>
      <div className="viewfinder">
        <video ref={videoRef} muted playsInline />
        {cameraLive ? (
          <div className="finder-leds">
            <Signal on={pose} label="Kropp" />
            <Signal on={face} label="Ansikte" />
          </div>
        ) : (
          <button type="button" className="finder-open" onClick={onOpenCamera}>
            <span className="key-inline">
              {opening ? 'Öppnar kameran…' : 'Öppna kameran'}
            </span>
          </button>
        )}
      </div>
      {notes.map((note) => (
        <p key={note.text} className={note.tone === 'bad' ? 'bad' : 'note'}>
          {note.text}
        </p>
      ))}
    </>
  )
}

export function HejaGestures({
  triggers,
  enabled,
  levels,
  sensitivity,
  volume,
  testSound,
  onToggle,
  onSensitivity,
  onVolume,
  onTestSound,
  onPreviewSound,
}: {
  triggers: Trigger[]
  enabled: Record<string, boolean>
  levels: Record<string, number>
  sensitivity: number
  volume: number
  testSound: boolean
  onToggle: (id: string, value: boolean) => void
  onSensitivity: (value: number) => void
  onVolume: (value: number) => void
  onTestSound: (value: boolean) => void
  onPreviewSound: (trigger: Trigger) => void
}) {
  return (
    <>
      <ul className="stack">
        {triggers.map((trigger) => {
          const level = levels[trigger.id] ?? 0
          const hot = level >= 0.999
          const lit = Math.round(level * 12)
          return (
            <li key={trigger.id} className={hot ? 'gesture is-hot' : 'gesture'}>
              <div className="gesture-row">
                <input
                  type="checkbox"
                  checked={enabled[trigger.id] ?? false}
                  aria-label={trigger.label}
                  onChange={(event) =>
                    onToggle(trigger.id, event.target.checked)
                  }
                />
                <span className="gesture-icon">
                  <GestureIcon name={trigger.icon} />
                </span>
                <div className="gesture-copy">
                  <div className="gesture-top">
                    <span className="gesture-name">
                      {trigger.label}
                      {hot ? <span className="now">Nu</span> : null}
                    </span>
                    <button
                      type="button"
                      className="key-inline"
                      onClick={() => onPreviewSound(trigger)}
                    >
                      Lyssna
                    </button>
                  </div>
                  <p className="hint">{trigger.hint}</p>
                  <div
                    className="meter"
                    role="meter"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(level * 100)}
                    aria-label={trigger.label}
                  >
                    {Array.from({ length: 12 }, (_, index) => (
                      <i
                        key={index}
                        className={index < lit ? 'on' : undefined}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </li>
          )
        })}
      </ul>
      <label className="field">
        <span>Känslighet {sensitivity.toFixed(1)}</span>
        <input
          type="range"
          min={0.6}
          max={1.6}
          step={0.1}
          value={sensitivity}
          onChange={(event) => onSensitivity(Number(event.target.value))}
        />
      </label>
      <label className="field">
        <span>Volym {Math.round(volume * 100)}</span>
        <input
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={volume}
          onChange={(event) => onVolume(Number(event.target.value))}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={testSound}
          onChange={(event) => onTestSound(event.target.checked)}
        />
        Testljud när en gest träffar
      </label>
    </>
  )
}

function Signal({ on, label }: { on: boolean; label: string }) {
  return (
    <span className={on ? 'led-tag is-on' : 'led-tag'}>
      <i className="led" aria-hidden="true" />
      {label}
    </span>
  )
}

function GestureIcon({ name }: { name: TriggerIcon }) {
  const props = {
    viewBox: '0 0 24 24',
    className: 'h-5 w-5 gesture-svg',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.8,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true,
  }
  if (name === 'arms') {
    return (
      <svg {...props}>
        <path d="M8 21V11L4 4M16 21V11l4-7" />
      </svg>
    )
  }
  if (name === 'hand') {
    return (
      <svg {...props}>
        <path d="M12 21V9L8 3" />
      </svg>
    )
  }
  if (name === 'head') {
    return (
      <svg {...props}>
        <circle cx="12" cy="8" r="3.2" />
        <path d="M5 6.5 8.2 10M19 6.5 15.8 10M8 21v-4.5a4 4 0 0 1 8 0V21" />
      </svg>
    )
  }
  if (name === 'yawn') {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="8" />
        <ellipse cx="12" cy="14" rx="2.2" ry="3" />
      </svg>
    )
  }
  if (name === 'smile') {
    return (
      <svg {...props}>
        <circle cx="12" cy="12" r="8" />
        <path d="M8.5 13.5c.8 1.4 2 2.1 3.5 2.1s2.7-.7 3.5-2.1" />
      </svg>
    )
  }
  if (name === 'leave') {
    return (
      <svg {...props}>
        <path d="M10 21V5a2 2 0 0 1 2-2h7v18M10 12H4m0 0 2.5-2.5M4 12l2.5 2.5" />
      </svg>
    )
  }
  if (name === 'cough') {
    return (
      <svg {...props}>
        <path d="M5 13h3l2-3 2 6 2-3h5" />
      </svg>
    )
  }
  return (
    <svg {...props}>
      <path d="M5 10v4h3l4 3V7L8 10H5M16 10l4 4M20 10l-4 4" />
    </svg>
  )
}
