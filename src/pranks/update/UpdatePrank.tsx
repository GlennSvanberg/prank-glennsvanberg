import { useEffect, useState } from 'react'

import { playBsod } from '../audio'
import {
  PrankChrome,
  PrankReveal,
  SetupFrame,
  usePrankSession,
} from '../session'

type Language = 'sv' | 'en'

const COPY = {
  sv: {
    title: 'Arbetar med uppdateringar',
    complete: 'klart',
    warning: 'Stäng inte av datorn',
    funny: [
      'Installerar tålamod...',
      'Räknar dina musklick...',
      'Uppdaterar uppdateraren...',
      'Avinstallerar måndag...',
      'Optimerar kaffepausen...',
      'Letar efter fler procent...',
      'Synkar med framtiden...',
      'Nästan klart. Definierar om klart...',
      'Säkerhetskopierar dina suckar...',
      'Startar om procenträknaren...',
    ],
    bsodTitle: 'Din dator stötte på ett skämt och måste tänka efter.',
    bsodBody: 'Inget har gått sönder och ingenting samlades in.',
    stop: 'Stoppkod: OFFICE_PRANK',
  },
  en: {
    title: 'Working on updates',
    complete: 'complete',
    warning: "Don't turn off your computer",
    funny: [
      'Installing patience...',
      'Counting your mouse clicks...',
      'Updating the updater...',
      'Uninstalling Monday...',
      'Optimizing the coffee break...',
      'Looking for more percent...',
      'Syncing with the future...',
      'Almost done. Redefining done...',
      'Backing up your sighs...',
      'Restarting the percent counter...',
    ],
    bsodTitle: 'Your PC ran into a joke and needs to think about it.',
    bsodBody: 'Nothing broke, and nothing was collected.',
    stop: 'Stop code: OFFICE_PRANK',
  },
} as const

export function UpdatePrank() {
  const session = usePrankSession(10)
  const [language, setLanguage] = useState<Language>('sv')
  const [bsodOnKey, setBsodOnKey] = useState(true)

  return (
    <>
      {session.phase === 'setup' ? (
        <SetupFrame
          kicker="Uppdatering"
          title="Den blir aldrig klar"
          lede="En fullskärm som ser ut som en vanlig uppdatering. Procenten smyger, fastnar på 99, backar och byter meddelande. Ingen logotyp, bara snurran och texten."
          delay={session.delay}
          onDelayChange={session.setDelay}
          canStart
          onStart={session.start}
        >
          <fieldset>
            <legend className="text-sm font-medium">
              Språk på uppdateringsskärmen
            </legend>
            <div className="mt-3 flex gap-2">
              {(
                [
                  ['sv', 'Svenska'],
                  ['en', 'English'],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLanguage(id)}
                  className={`rounded-full px-4 py-2 text-sm ${
                    language === id ? 'bg-amber text-ink' : 'bg-black/30'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </fieldset>
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              className="mt-1 accent-amber"
              checked={bsodOnKey}
              onChange={(event) => setBsodOnKey(event.target.checked)}
            />
            <span>
              <span className="font-medium">Blåskärm om en tangent trycks</span>
              <span className="mt-1 block text-muted">
                Esc lämnar bara fullskärm. Den hemliga utgången avbryter pranket
                utan blåskärm.
              </span>
            </span>
          </label>
        </SetupFrame>
      ) : null}

      {session.phase !== 'setup' ? (
        <UpdateStage
          language={language}
          bsodOnKey={bsodOnKey}
          armed={session.phase === 'live'}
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

function UpdateStage({
  language,
  bsodOnKey,
  armed,
  onHome,
}: {
  language: Language
  bsodOnKey: boolean
  armed: boolean
  onHome: () => void
}) {
  const copy = COPY[language]
  const [percent, setPercent] = useState(12)
  const [funny, setFunny] = useState<string>(copy.funny[0])
  const [bsod, setBsod] = useState(false)
  const [showReveal, setShowReveal] = useState(false)

  useEffect(() => {
    if (!armed || bsod) return
    let current = 12
    let stuck = false
    let ticks = 0
    let timer = 0
    const tick = () => {
      ticks += 1
      const roll = Math.random()
      if (current >= 99) stuck = true
      if (ticks < 5) {
        current = Math.min(99, current + 1)
      } else if (stuck) {
        if (roll < 0.12) current = 68 + Math.floor(Math.random() * 20)
        else if (roll < 0.55) current = 95 + Math.floor(Math.random() * 4)
        else current = 99
      } else if (roll < 0.16 && current > 4) {
        current -= 1 + Math.floor(Math.random() * 4)
      } else if (roll < 0.28) {
        // stall
      } else {
        current = Math.min(99, current + 1)
      }
      setPercent(current)
      if (Math.random() < 0.22) {
        const index = Math.floor(Math.random() * copy.funny.length)
        setFunny(copy.funny[index] ?? '')
      }
      timer = window.setTimeout(tick, 650 + Math.random() * 1400)
    }
    timer = window.setTimeout(tick, 900)
    return () => window.clearTimeout(timer)
  }, [armed, bsod, copy.funny])

  useEffect(() => {
    if (!armed || !bsodOnKey || bsod) return
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat) return
      if (event.key === 'Escape') return
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (
        event.key === 'Shift' ||
        event.key === 'Control' ||
        event.key === 'Alt' ||
        event.key === 'Meta'
      ) {
        return
      }
      setBsod(true)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [armed, bsodOnKey, bsod])

  useEffect(() => {
    if (!bsod) return
    playBsod()
    const timer = window.setTimeout(() => setShowReveal(true), 4200)
    return () => window.clearTimeout(timer)
  }, [bsod])

  if (bsod) {
    return (
      <div
        data-testid="bsod"
        className="fixed inset-0 z-10 flex items-center bg-[#0078d7] px-10 text-white sm:px-24"
        style={{ fontFamily: 'Segoe UI, sans-serif', cursor: 'default' }}
      >
        <div className="max-w-3xl">
          <p className="text-7xl">:(</p>
          <p className="mt-8 text-2xl leading-snug sm:text-3xl">
            {copy.bsodTitle}
          </p>
          <p className="mt-6 text-lg">{copy.bsodBody}</p>
          <p className="mt-8 text-sm">{copy.stop}</p>
        </div>
        {showReveal ? <PrankReveal onHome={onHome} /> : null}
      </div>
    )
  }

  return (
    <div
      data-testid="update-screen"
      className="fixed inset-0 z-10 flex flex-col items-center justify-center text-white"
      style={{
        fontFamily: 'Segoe UI, sans-serif',
        cursor: 'none',
        background:
          'radial-gradient(1000px 700px at 50% 42%, #1a74c4 0%, #0c5ea8 48%, #084e8c 100%)',
      }}
    >
      <div className="flex gap-3" aria-hidden>
        {Array.from({ length: 5 }, (_, index) => (
          <span
            key={index}
            className="win-dot h-2.5 w-2.5 rounded-full bg-white"
            style={{ animationDelay: `${index * 0.14}s` }}
          />
        ))}
      </div>
      <p className="mt-10 text-[1.7rem]">{copy.title}</p>
      <p className="mt-3 text-lg">
        {percent}% {copy.complete}
      </p>
      <p className="mt-2 text-base opacity-95">{copy.warning}</p>
      <p className="mt-12 h-6 text-sm opacity-80" data-testid="update-message">
        {armed ? funny : ''}
      </p>
    </div>
  )
}
