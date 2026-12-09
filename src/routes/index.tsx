import { Link, createFileRoute } from '@tanstack/react-router'

import { pranks } from '../pranks/registry'
import type { PrankDefinition } from '../pranks/registry'

export const Route = createFileRoute('/')({
  component: Home,
})

function Home() {
  return (
    <main className="relative min-h-screen overflow-hidden">
      <div className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-amber/15 blur-3xl" />
      <div className="pointer-events-none absolute right-0 bottom-0 h-72 w-72 rounded-full bg-coral/10 blur-3xl" />
      <div className="relative mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
        <p className="text-xs font-semibold tracking-[0.22em] text-amber uppercase">
          prank.glennsvanberg.se
        </p>
        <h1 className="mt-3 max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
          Ofarliga kontorsprank
        </h1>
        <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted">
          Öppna en sida på kollegans dator, ställ in den och tryck Starta. Gå
          därifrån. När de rör musen eller tangentbordet händer något lustigt.
          Allt körs i webbläsaren. Ingenting laddas upp, inga konton, ingen
          spårning.
        </p>

        <ol className="mt-6 grid gap-3 text-sm text-paper sm:grid-cols-3">
          {[
            'Öppna pranket på deras dator.',
            'Välj inställningar och tryck Starta.',
            'Gå därifrån innan tiden tar slut.',
          ].map((step, index) => (
            <li
              key={step}
              className="rounded-2xl border border-line bg-ink-2/80 px-4 py-3"
            >
              <span className="text-amber">0{index + 1}</span>
              <span className="mt-1 block">{step}</span>
            </li>
          ))}
        </ol>

        <section className="mt-6 grid gap-5 md:grid-cols-3">
          {pranks.map((prank) => (
            <PrankCard key={prank.id} prank={prank} />
          ))}
        </section>
      </div>
    </main>
  )
}

function PrankCard({ prank }: { prank: PrankDefinition }) {
  return (
    <article className="rise-in flex flex-col rounded-3xl border border-line bg-ink-2 p-4">
      <div className="flex h-28 items-center justify-center rounded-2xl bg-black/40">
        <CardArt id={prank.id} />
      </div>
      <h2 className="mt-4 text-2xl font-semibold">{prank.name}</h2>
      <p className="mt-1 text-sm text-amber">{prank.tagline}</p>
      <p className="mt-3 flex-1 text-sm leading-relaxed text-muted">
        {prank.description}
      </p>
      <Link
        to={prank.to}
        data-testid={`open-${prank.id}`}
        className="mt-4 inline-flex items-center justify-center rounded-full bg-paper px-4 py-2.5 text-sm font-semibold text-ink hover:bg-amber"
      >
        Starta
      </Link>
    </article>
  )
}

function CardArt({ id }: { id: string }) {
  if (id === 'skarmdump') {
    return (
      <svg width="120" height="78" viewBox="0 0 120 78" aria-hidden>
        <rect x="8" y="6" width="104" height="60" rx="6" fill="#2a261f" />
        <path
          d="M16 18h88v8H16zM16 32h40v6H16zM16 44h64v6H16z"
          fill="#ffb020"
          opacity="0.9"
        />
        <path
          d="M20 70c18 10 40 14 70-6"
          stroke="#ff5c39"
          strokeWidth="3"
          fill="none"
        />
      </svg>
    )
  }
  if (id === 'chatt') {
    return (
      <svg width="120" height="78" viewBox="0 0 120 78" aria-hidden>
        <rect x="18" y="12" width="58" height="32" rx="8" fill="#5b5fc7" />
        <rect x="40" y="32" width="62" height="32" rx="8" fill="#f4efe6" />
        <circle cx="52" cy="48" r="2" fill="#14120e" />
        <circle cx="62" cy="48" r="2" fill="#14120e" />
        <circle cx="72" cy="48" r="2" fill="#14120e" />
      </svg>
    )
  }
  return (
    <svg width="120" height="78" viewBox="0 0 120 78" aria-hidden>
      <circle cx="34" cy="40" r="5" fill="#f4efe6" opacity="0.35" />
      <circle cx="50" cy="40" r="5" fill="#f4efe6" />
      <circle cx="66" cy="40" r="5" fill="#f4efe6" opacity="0.7" />
      <circle cx="82" cy="40" r="5" fill="#f4efe6" opacity="0.25" />
      <text
        x="60"
        y="68"
        textAnchor="middle"
        fill="#ffb020"
        fontSize="12"
        fontFamily="Segoe UI, sans-serif"
      >
        99%
      </text>
    </svg>
  )
}
