import { useEffect, useRef, useState } from 'react'

import { subscribeCommands } from '../../remote/bus'
import { stangRemoteActions } from '../../remote/catalog'
import { RemoteEffects } from '../../remote/effects'
import { RemoteExtras } from '../../remote/RemoteExtras'
import { RemoteOffer } from '../../remote/RemoteOffer'
import { useRemoteHost } from '../../remote/useRemote'
import { useMultiScreen } from '../multiScreen'
import { PrankChrome, ScreenSetup, SetupFrame, usePrankSession } from '../session'

type ButtonKind = 'windows' | 'mac' | 'label'

function buttonKind(value: string | null): ButtonKind {
  if (value === 'mac' || value === 'label') return value
  return 'windows'
}
type Spot = { x: number; y: number; screen: number; wobble: boolean }

export function StangPrank() {
  const screens = useMultiScreen('prank-stang')
  const session = usePrankSession({ beforeExit: () => screens.closeAll() })
  const remote = useRemoteHost({
    prank: 'stang',
    name: 'Stängknappen',
    actions: stangRemoteActions,
    onExit: session.exit,
  })
  const [kind, setKind] = useState<ButtonKind>('windows')

  if (screens.role === 'pending') return null

  return (
    <>
      <RemoteEffects live={session.phase === 'live' || screens.role === 'secondary'} />
      {session.phase === 'setup' && screens.role === 'primary' ? (
        <SetupFrame
          kicker="Stängknappen"
          title="Den går inte att träffa"
          lede="En svart skärm och en stängknapp som flyr. Den går att klicka i två sekunder om fjärrkontrollen fryser den."
          canStart
          onStart={() => {
            session.start()
            void screens.launch('/stang', { kind })
          }}
        >
          <div className="flex gap-2">
            {(
              [
                ['windows', 'Windows-kryss'],
                ['mac', 'Mac-prick'],
                ['label', 'Stäng'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={`rounded-full px-3 py-1 text-sm ${kind === id ? 'bg-amber text-ink' : 'bg-ink'}`}
                onClick={() => setKind(id)}
              >
                {label}
              </button>
            ))}
          </div>
          <ScreenSetup screens={screens} path="/stang" extra={{ kind }} />
          <RemoteOffer
            enabled={remote.enabled}
            onEnabled={remote.setEnabled}
            code={remote.code}
            url={remote.url}
            qr={remote.qr}
            status={remote.status}
          />
          <RemoteExtras />
        </SetupFrame>
      ) : (
        <StangStage
          kind={screens.role === 'secondary' ? buttonKind(screens.params.get('kind')) : kind}
          screens={screens}
        />
      )}
      <PrankChrome fullscreen={session.fullscreen} onExit={session.exit} onRefull={session.enterFullscreen} />
    </>
  )
}

function StangStage(props: { kind: ButtonKind; screens: ReturnType<typeof useMultiScreen> }) {
  const [spot, setSpot] = useState<Spot>({ x: 0.7, y: 0.3, screen: 0, wobble: false })
  const [note, setNote] = useState('')
  const frozen = useRef(0)
  const escapes = useRef(0)
  const cooling = useRef(false)
  const mine = props.screens.screenIndex

  function place(next: Spot) {
    setSpot(next)
    props.screens.post({ type: 'button', ...next })
  }

  function flee() {
    if (Date.now() < frozen.current || cooling.current) return
    cooling.current = true
    window.setTimeout(() => {
      cooling.current = false
    }, 280)
    escapes.current += 1
    const jump = (props.screens.detected ?? 1) > 1 && Math.random() < 0.35
    const screen = jump ? (spot.screen + 1) % Math.max(props.screens.detected ?? 2, 2) : spot.screen
    place({
      x: 0.08 + Math.random() * 0.84,
      y: 0.08 + Math.random() * 0.8,
      screen,
      wobble: Math.random() < 0.35,
    })
    if (escapes.current === 10) {
      setNote('nice try')
      window.setTimeout(() => setNote(''), 1000)
    }
  }

  useEffect(() => {
    if (props.screens.role === 'primary') {
      place({ x: 0.62, y: 0.28, screen: 0, wobble: false })
    }
    return props.screens.subscribe((packet) => {
      if (packet.type !== 'button') return
      if (typeof packet.x !== 'number' || typeof packet.y !== 'number') return
      setSpot({
        x: packet.x,
        y: packet.y,
        screen: typeof packet.screen === 'number' ? packet.screen : 0,
        wobble: packet.wobble === true,
      })
    })
  }, [props.screens])

  useEffect(() => {
    return subscribeCommands((command) => {
      if (command.id === 'move') flee()
      if (command.id === 'freeze') frozen.current = Date.now() + 2000
    })
  }, [])

  useEffect(() => {
    const block = (event: KeyboardEvent) => {
      if (event.key === 'Tab' || event.key === 'Enter' || event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('keydown', block, true)
    return () => window.removeEventListener('keydown', block, true)
  }, [])

  useEffect(() => {
    const onMove = (event: PointerEvent) => {
      if (spot.screen !== mine) return
      const bx = spot.x * window.innerWidth
      const by = spot.y * window.innerHeight
      const dx = event.clientX - bx
      const dy = event.clientY - by
      if (dx * dx + dy * dy < 120 * 120) flee()
    }
    window.addEventListener('pointermove', onMove)
    return () => window.removeEventListener('pointermove', onMove)
  })

  const visible = spot.screen === mine

  return (
    <main className="min-h-screen cursor-auto bg-black text-white">
      {visible ? (
        <button
          type="button"
          tabIndex={-1}
          className={`absolute ${spot.wobble ? 'stang-wobble' : ''}`}
          style={{
            left: `${spot.x * 100}%`,
            top: `${spot.y * 100}%`,
            transform: 'translate(-50%, -50%)',
            transition: 'left 180ms linear, top 180ms linear',
          }}
          onPointerDown={(event) => {
            if (Date.now() < frozen.current) return
            event.preventDefault()
            flee()
          }}
        >
          {props.kind === 'windows' ? (
            <span className="grid h-8 w-12 place-items-center bg-white text-lg text-black">✕</span>
          ) : null}
          {props.kind === 'mac' ? <span className="block h-4 w-4 rounded-full bg-[#ff5f57]" /> : null}
          {props.kind === 'label' ? (
            <span className="rounded bg-white px-3 py-1 text-sm text-black">Stäng</span>
          ) : null}
        </button>
      ) : null}
      {note ? <p className="absolute bottom-8 left-1/2 -translate-x-1/2 text-xs text-white/70">{note}</p> : null}
    </main>
  )
}
