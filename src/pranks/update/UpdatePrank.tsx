import { useEffect, useState } from 'react'

import { publishCommand, subscribeCommands } from '../../remote/bus'
import { updateRemoteActions } from '../../remote/catalog'
import { RemoteEffects } from '../../remote/effects'
import { RemoteOffer } from '../../remote/RemoteOffer'
import { useRemoteHost } from '../../remote/useRemote'
import { playBsod } from '../audio'
import { useMultiScreen } from '../multiScreen'
import {
  PrankChrome,
  PrankReveal,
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

const LINES = [
  'Förbereder Windows',
  'Arbetar med uppdateringar',
  'Nästan klart',
  'Stänger av en gång till',
  'Låter bli att starta om',
  'Räknar till 99',
  'Tar en kaffe',
]

export function UpdatePrank() {
  const screens = useMultiScreen('prank-update')
  const session = usePrankSession({ beforeExit: () => screens.closeAll() })
  const remote = useRemoteHost({
    prank: 'uppdatering',
    name: 'Uppdatering',
    actions: updateRemoteActions,
    onExit: session.exit,
  })
  const [lang, setLang] = useState<'sv' | 'en'>('sv')
  const [allowBsod, setAllowBsod] = useState(true)
  const [trigger, setTrigger] = useState<TriggerChoice>(DEFAULT_TRIGGER)
  const [watch, setWatch] = useState<TriggerWatch>({ mode: 'now' })
  const [covered, setCovered] = useState(false)

  if (screens.role === 'pending') return null

  return (
    <>
      <RemoteEffects
        live={session.phase === 'live' || screens.role === 'secondary'}
      />
      {session.phase === 'setup' && screens.role === 'primary' ? (
        <SetupFrame
          title="Uppdatering"
          canStart
          onReset={() => {
            setLang('sv')
            setAllowBsod(true)
            setTrigger(DEFAULT_TRIGGER)
            setCovered(false)
            remote.setEnabled(false)
          }}
          aside={
            <RemoteOffer
              enabled={remote.enabled}
              onEnabled={remote.setEnabled}
              code={remote.code}
              qr={remote.qr}
              status={remote.status}
            />
          }
          onStart={() => {
            const next = beginTrigger(trigger)
            setWatch(next)
            setCovered(next.mode !== 'now')
            session.start()
            void screens.launch('/uppdatering', {
              lang,
              bsod: allowBsod ? '1' : '0',
              trigger: trigger.mode,
              minutes: String(trigger.idleMinutes),
            })
          }}
        >
          <div className="segs">
            <button
              type="button"
              className={lang === 'sv' ? 'seg is-on' : 'seg'}
              onClick={() => setLang('sv')}
            >
              Svenska
            </button>
            <button
              type="button"
              className={lang === 'en' ? 'seg is-on' : 'seg'}
              onClick={() => setLang('en')}
            >
              English
            </button>
          </div>
          <label className="check">
            <input
              type="checkbox"
              checked={allowBsod}
              onChange={(event) => setAllowBsod(event.target.checked)}
            />
            Blåskärm om någon trycker en tangent
          </label>
          <TriggerFields value={trigger} onChange={setTrigger} />
          <ScreenSetup
            screens={screens}
            path="/uppdatering"
            extra={{
              lang,
              bsod: allowBsod ? '1' : '0',
              trigger: trigger.mode,
              minutes: String(trigger.idleMinutes),
            }}
          />
        </SetupFrame>
      ) : (
        <UpdateStage
          lang={
            screens.role === 'secondary'
              ? screens.params.get('lang') === 'en'
                ? 'en'
                : 'sv'
              : lang
          }
          allowBsod={
            screens.role === 'secondary'
              ? screens.params.get('bsod') !== '0'
              : allowBsod
          }
          screens={screens}
          onExit={session.exit}
          onCover={setCovered}
          watch={
            screens.role === 'secondary'
              ? secondaryWatch(screens.params.get('trigger'))
              : watch
          }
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

function UpdateStage(props: {
  lang: 'sv' | 'en'
  allowBsod: boolean
  screens: ReturnType<typeof useMultiScreen>
  onExit: () => void
  onCover?: (covered: boolean) => void
  watch: TriggerWatch
}) {
  const [percent, setPercent] = useState(12)
  const [line, setLine] = useState(LINES[0])
  const [bsod, setBsod] = useState(false)
  const [owner, setOwner] = useState(props.screens.role !== 'secondary')
  const holding = useHolding(props.watch, props.screens)

  useEffect(() => {
    if (!holding) props.onCover?.(false)
  }, [holding, props.onCover])

  useEffect(() => {
    if (!owner || bsod || holding) return
    const timer = window.setInterval(() => {
      setPercent((current) => {
        let next = current
        if (current < 30) next = current + 1
        else if (current > 96 && Math.random() < 0.35) next = current - 2
        else if (Math.random() < 0.55) next = Math.min(99, current + 1)
        return Math.max(4, Math.min(99, next))
      })
      if (Math.random() < 0.2)
        setLine(LINES[Math.floor(Math.random() * LINES.length)])
    }, 900)
    return () => window.clearInterval(timer)
  }, [owner, bsod, holding])

  useEffect(() => {
    if (!owner) return
    props.screens.post({ type: 'progress', percent, line, bsod })
  }, [percent, line, bsod, owner, props.screens])

  useEffect(() => {
    return props.screens.subscribe((packet) => {
      if (packet.type !== 'progress') return
      setOwner(false)
      if (typeof packet.percent === 'number') setPercent(packet.percent)
      if (typeof packet.line === 'string') setLine(packet.line)
      if (packet.bsod === true) setBsod(true)
    })
  }, [props.screens])

  useEffect(() => {
    if (holding) return
    const onKey = (event: KeyboardEvent) => {
      if (!props.allowBsod) return
      if (event.key === 'Escape') return
      if (event.ctrlKey && event.shiftKey) return
      setBsod(true)
      props.screens.post({ type: 'progress', percent, line, bsod: true })
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [holding, props.allowBsod, props.screens, percent, line])

  useEffect(() => {
    if (!bsod) return
    playBsod()
  }, [bsod])

  useEffect(() => {
    return subscribeCommands((command) => {
      if (command.id === 'percent99') setPercent(99)
      if (command.id === 'bsod') setBsod(true)
      if (command.id === 'restart' || command.id === 'reset') {
        setBsod(false)
        setPercent(12)
        setLine(LINES[0])
      }
    })
  }, [])

  if (holding && !bsod) {
    return <main className="min-h-screen bg-black" data-testid="trigger-wait" />
  }

  if (bsod) {
    return (
      <main className="grid min-h-screen place-items-center bg-[#0078d4] p-8 text-white">
        <div className="max-w-xl">
          <p className="text-7xl">:(</p>
          <p className="mt-6 text-2xl">
            {props.lang === 'en'
              ? 'Your PC ran into a problem and needs to restart.'
              : 'Datorn stötte på ett problem och behöver starta om.'}
          </p>
        </div>
        <PrankReveal onHome={props.onExit} />
      </main>
    )
  }

  return (
    <main className="grid min-h-screen place-items-center bg-[#0078d4] text-white">
      <div className="w-72">
        <div className="h-1 overflow-hidden rounded bg-white/30">
          <div className="h-full bg-white" style={{ width: `${percent}%` }} />
        </div>
        <p className="mt-6 text-sm" data-testid="update-percent">
          {props.lang === 'en'
            ? 'Working on updates'
            : 'Arbetar med uppdateringar'}{' '}
          {percent}%
        </p>
        <p className="mt-2 text-sm text-white/80">{line}</p>
      </div>
    </main>
  )
}
