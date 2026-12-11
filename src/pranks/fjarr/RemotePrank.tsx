import { useState } from 'react'
import type { ReactNode } from 'react'

import { publishCommand } from '../../remote/bus'
import {
  callActions,
  ljudboardActions,
  sabotageActions,
  typistActions,
  windowActions,
} from '../../remote/catalog'
import { RemoteEffects } from '../../remote/effects'
import { NotifyButton, PipButton } from '../../remote/RemoteExtras'
import { RemoteOffer } from '../../remote/RemoteOffer'
import { openPipWindow } from '../../remote/pip'
import { useRemoteHost } from '../../remote/useRemote'
import type { RemoteAction } from '../../remote/types'
import { PrankChrome, SetupFrame, usePrankSession } from '../session'

const desk =
  'radial-gradient(1200px 700px at 18% 8%, #3d5d8a, #1a2744 52%, #101820)'

function ControlledPrank(props: {
  id: string
  name: string
  actions: RemoteAction[]
  fullscreen: boolean
  reset: boolean
  pip?: boolean
  setup?: ReactNode
}) {
  const session = usePrankSession()
  const remote = useRemoteHost({
    prank: props.id,
    name: props.name,
    actions: props.actions,
    onExit: session.exit,
    defaultEnabled: true,
  })
  const [setupKey, setSetupKey] = useState(0)

  return (
    <>
      <RemoteEffects live={session.phase === 'live'} />
      {session.phase === 'setup' ? (
        <SetupFrame
          title={props.name}
          canStart
          onStart={() => session.start({ fullscreen: props.fullscreen })}
          onReset={() => setSetupKey((value) => value + 1)}
          aside={
            <RemoteOffer
              locked
              enabled={remote.enabled}
              code={remote.code}
              qr={remote.qr}
              status={remote.status}
            />
          }
        >
          {props.setup ? <div key={setupKey}>{props.setup}</div> : null}
        </SetupFrame>
      ) : (
        <main className="min-h-screen" style={{ background: desk }} />
      )}
      {session.phase === 'live' ? (
        <PrankChrome
          fullscreen={props.fullscreen ? session.fullscreen : false}
          showRefull={props.fullscreen}
          onExit={session.exit}
          onRefull={session.enterFullscreen}
          onReset={
            props.reset
              ? () => publishCommand({ type: 'command', id: 'reset' })
              : undefined
          }
          onPip={props.pip ? () => void openPipWindow() : undefined}
        />
      ) : null}
    </>
  )
}

export function LjudboardPrank() {
  return (
    <ControlledPrank
      id="ljudboard"
      name="Ljudboard"
      actions={ljudboardActions}
      fullscreen={false}
      reset={false}
      setup={<NotifyButton />}
    />
  )
}

export function SabotagePrank() {
  return (
    <ControlledPrank
      id="skarmsabotage"
      name="Skärmsabotage"
      actions={sabotageActions}
      fullscreen
      reset
    />
  )
}

export function TypistPrank() {
  return (
    <ControlledPrank
      id="spokskrivare"
      name="Spökskrivare"
      actions={typistActions}
      fullscreen
      reset
    />
  )
}

export function CallPrank() {
  return (
    <ControlledPrank
      id="samtal"
      name="Falskt Teams-samtal"
      actions={callActions}
      fullscreen
      reset
    />
  )
}

export function WindowPrank() {
  return (
    <ControlledPrank
      id="fonster"
      name="Flytande fönster"
      actions={windowActions}
      fullscreen
      reset
      pip
      setup={<PipButton />}
    />
  )
}
