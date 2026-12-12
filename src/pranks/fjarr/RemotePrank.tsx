import { useState } from 'react'
import type { ReactNode } from 'react'

import { ljudboardActions, windowActions } from '../../remote/catalog'
import { RemoteEffects } from '../../remote/effects'
import { PipButton } from '../../remote/RemoteExtras'
import { RemoteOffer } from '../../remote/RemoteOffer'
import { useRemoteHost } from '../../remote/useRemote'
import type { RemoteAction } from '../../remote/types'
import { SetupFrame, usePrankSession } from '../session'

const desk =
  'radial-gradient(1200px 700px at 18% 8%, #3d5d8a, #1a2744 52%, #101820)'

function ControlledPrank(props: {
  id: string
  name: string
  actions: RemoteAction[]
  fullscreen: boolean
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
      setup={<PipButton />}
    />
  )
}
