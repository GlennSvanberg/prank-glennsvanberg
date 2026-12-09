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
  const [reveal, setReveal] = useState<'nothing' | 'pranked' | 'rickroll'>('pranked')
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
    const next = [...victims.filter((victim) => victim.sub.endpoint !== incoming.endpoint), { name, sub: incoming }]
    setVictims(next)
    setPicked([incoming.endpoint])
    saveVictims(next)
    setIncoming(null)
    window.history.replaceState(null, '', window.location.pathname)
  }

  function send() {
    const targets = victims.filter((victim) => picked.includes(victim.sub.endpoint))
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
        const ok = responses.filter((response) => response.status === 201).length
        setNote(`${ok} av ${responses.length} skickades.`)
      })
    }, wait)
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col gap-5 px-4 py-6">
      <h1 className="text-3xl font-semibold">Skicka notis</h1>
      {incoming ? (
        <form
          className="grid gap-3 rounded-2xl border border-line p-4"
          onSubmit={(event) => {
            event.preventDefault()
            remember()
          }}
        >
          <label className="grid gap-2 text-sm">
            Namn
            <input
              value={name}
              className="rounded-xl border border-line bg-ink px-3 py-2"
              onChange={(event) => setName(event.target.value)}
            />
          </label>
          <button type="submit" className="rounded-full bg-amber px-4 py-2 font-semibold text-ink">
            Spara
          </button>
        </form>
      ) : null}
      <fieldset className="grid gap-2 text-sm">
        <legend>Datorer</legend>
        {victims.length === 0 ? <p>Inga sparade ännu.</p> : null}
        {victims.map((victim) => (
          <label key={victim.sub.endpoint} className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={picked.includes(victim.sub.endpoint)}
              onChange={(event) => {
                setPicked((current) =>
                  event.target.checked
                    ? [...current, victim.sub.endpoint]
                    : current.filter((item) => item !== victim.sub.endpoint),
                )
              }}
            />
            {victim.name}
          </label>
        ))}
      </fieldset>
      <div className="flex flex-wrap gap-2">
        {PUSH_APPS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`rounded-full px-3 py-1 text-sm ${app === item.id ? 'bg-amber text-ink' : 'bg-ink'}`}
            onClick={() => {
              setApp(item.id)
              setTitle(item.title)
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-2">
        {PUSH_PRESETS.map((preset) => (
          <button
            key={preset.body}
            type="button"
            className="rounded-full bg-ink px-3 py-1 text-sm"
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
      <label className="grid gap-2 text-sm">
        Rubrik
        <input
          value={title}
          className="rounded-xl border border-line bg-ink px-3 py-2"
          onChange={(event) => setTitle(event.target.value)}
        />
      </label>
      <label className="grid gap-2 text-sm">
        Text
        <textarea
          value={text}
          rows={3}
          className="rounded-xl border border-line bg-ink px-3 py-2"
          onChange={(event) => setText(event.target.value)}
        />
      </label>
      <label className="grid gap-2 text-sm">
        Skicka om X minuter (0 är nu)
        <input
          type="number"
          min={0}
          value={minutes}
          className="rounded-xl border border-line bg-ink px-3 py-2"
          onChange={(event) => setMinutes(Number(event.target.value))}
        />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={stay} onChange={(event) => setStay(event.target.checked)} />
        Stanna på skärmen
      </label>
      <label className="grid gap-2 text-sm">
        Klick öppnar
        <select
          value={reveal}
          className="rounded-xl border border-line bg-ink px-3 py-2"
          onChange={(event) => setReveal(event.target.value as 'nothing' | 'pranked' | 'rickroll')}
        >
          <option value="nothing">Ingenting</option>
          <option value="pranked">Du blev prankad</option>
          <option value="rickroll">Rickroll</option>
        </select>
      </label>
      <button type="button" className="rounded-2xl bg-amber px-4 py-3 font-semibold text-ink" onClick={send}>
        Skicka notis
      </button>
      {note ? <p data-testid="push-note">{note}</p> : null}
    </main>
  )
}
