import { useEffect, useState } from 'react'

import { PUSH_APPS, PUSH_PRESETS } from './apps'
import type { PushAppId } from './apps'
import { decodeSub } from './codec'
import type { PushSub } from './codec'

type Victim = {
  name: string
  sub: PushSub
}

const STORAGE = 'prank-push-victims'

function loadVictims(): Victim[] {
  try {
    const raw = localStorage.getItem(STORAGE)
    if (!raw) return []
    const parsed = JSON.parse(raw) as Victim[]
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveVictims(victims: Victim[]) {
  localStorage.setItem(STORAGE, JSON.stringify(victims))
}

export function PushRemote() {
  const [victims, setVictims] = useState<Victim[]>([])
  const [picked, setPicked] = useState<string[]>([])
  const [incoming, setIncoming] = useState<PushSub | null>(null)
  const [name, setName] = useState('Kalles dator')
  const [app, setApp] = useState<PushAppId>('teams')
  const [title, setTitle] = useState('Anna Lindqvist')
  const [text, setText] = useState('Har du en minut?')
  const [minutes, setMinutes] = useState(0)
  const [stay, setStay] = useState(true)
  const [reveal, setReveal] = useState<'nothing' | 'pranked' | 'rickroll'>(
    'pranked',
  )
  const [note, setNote] = useState('')

  useEffect(() => {
    setVictims(loadVictims())
    const hash = window.location.hash.replace(/^#/, '')
    if (!hash) return
    void decodeSub(hash).then((sub) => {
      if (sub) setIncoming(sub)
    })
  }, [])

  function remember() {
    if (!incoming) return
    const next = [
      ...victims.filter((victim) => victim.sub.endpoint !== incoming.endpoint),
      { name, sub: incoming },
    ]
    setVictims(next)
    setPicked([incoming.endpoint])
    saveVictims(next)
    setIncoming(null)
    window.history.replaceState(null, '', window.location.pathname)
  }

  function send() {
    const targets = victims.filter((victim) =>
      picked.includes(victim.sub.endpoint),
    )
    if (targets.length === 0) {
      setNote('Välj minst en dator.')
      return
    }
    const wait = Math.max(0, minutes) * 60_000
    setNote(wait ? `Skickas om ${minutes} min.` : 'Skickar…')
    window.setTimeout(() => {
      void Promise.all(
        targets.map((victim) =>
          fetch('/api/push', {
            method: 'POST',
            headers: { 'content-type': 'application/json' },
            body: JSON.stringify({
              subscription: victim.sub,
              title,
              text,
              app,
              requireInteraction: stay,
              reveal: reveal === 'nothing' ? '' : reveal,
            }),
          }),
        ),
      ).then((responses) => {
        const ok = responses.filter(
          (response) => response.status === 201,
        ).length
        setNote(`${ok} av ${responses.length} skickades.`)
      })
    }, wait)
  }

  return (
    <main className="ui setup">
      <div className="setup-wrap">
        <a href="/" className="back">
          ← Prank
        </a>
        <h1>Skicka notis</h1>
        <div className="controls">
          {incoming ? (
            <form
              className="dock"
              onSubmit={(event) => {
                event.preventDefault()
                remember()
              }}
            >
              <label className="field">
                Namn
                <input
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                />
              </label>
              <button type="submit" className="btn-go">
                Spara
              </button>
            </form>
          ) : null}
          <fieldset>
            <legend>Datorer</legend>
            {victims.length === 0 ? (
              <p className="note">Inga sparade ännu.</p>
            ) : null}
            {victims.map((victim) => (
              <label key={victim.sub.endpoint} className="check">
                <input
                  type="checkbox"
                  checked={picked.includes(victim.sub.endpoint)}
                  onChange={(event) => {
                    setPicked((current) =>
                      event.target.checked
                        ? [...current, victim.sub.endpoint]
                        : current.filter(
                            (item) => item !== victim.sub.endpoint,
                          ),
                    )
                  }}
                />
                {victim.name}
              </label>
            ))}
          </fieldset>
          <div className="segs">
            {PUSH_APPS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={app === item.id ? 'seg is-on' : 'seg'}
                onClick={() => {
                  setApp(item.id)
                  setTitle(item.title)
                }}
              >
                {item.label}
              </button>
            ))}
          </div>
          <div className="segs">
            {PUSH_PRESETS.map((preset) => (
              <button
                key={preset.body}
                type="button"
                className="seg"
                onClick={() => {
                  setApp(preset.app)
                  setTitle(preset.title)
                  setText(preset.body)
                }}
              >
                {preset.title}: {preset.body}
              </button>
            ))}
          </div>
          <label className="field">
            Rubrik
            <input
              value={title}
              onChange={(event) => setTitle(event.target.value)}
            />
          </label>
          <label className="field">
            Text
            <textarea
              value={text}
              rows={3}
              onChange={(event) => setText(event.target.value)}
            />
          </label>
          <label className="field">
            Skicka om X minuter (0 är nu)
            <input
              type="number"
              min={0}
              value={minutes}
              onChange={(event) => setMinutes(Number(event.target.value))}
            />
          </label>
          <label className="check">
            <input
              type="checkbox"
              checked={stay}
              onChange={(event) => setStay(event.target.checked)}
            />
            Stanna på skärmen
          </label>
          <label className="field">
            Klick öppnar
            <select
              value={reveal}
              onChange={(event) =>
                setReveal(
                  event.target.value as 'nothing' | 'pranked' | 'rickroll',
                )
              }
            >
              <option value="nothing">Ingenting</option>
              <option value="pranked">Du blev prankad</option>
              <option value="rickroll">Rickroll</option>
            </select>
          </label>
          <button type="button" className="btn-go" onClick={send}>
            Skicka notis
          </button>
          {note ? <p data-testid="push-note">{note}</p> : null}
        </div>
      </div>
    </main>
  )
}
