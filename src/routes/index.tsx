import { Link, createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'

import { prankCategories, pranks } from '../pranks/registry'

export const Route = createFileRoute('/')({
  component: Home,
  head: () => ({
    meta: [{ title: 'Prank' }],
  }),
})

const stamps: Record<(typeof prankCategories)[number], string> = {
  Teams: 'var(--color-cobalt)',
  Skärm: 'var(--color-ochre)',
  Rummet: 'var(--color-forest)',
  Fjärrstyrning: 'var(--color-ink)',
}

function Home() {
  const order = new Map(pranks.map((prank, index) => [prank.id, index]))
  return (
    <main className="ui home">
      <div className="home-wrap">
        <header className="mast">
          <h1>
            Prank
            <i className="mast-dot" aria-hidden="true" />
          </h1>
          <div className="mast-rule" />
        </header>
        {prankCategories.map((category) => (
          <section key={category}>
            <h2 className="cat">
              <i
                className="cat-stamp"
                style={{ background: stamps[category] }}
                aria-hidden="true"
              />
              {category}
            </h2>
            <div className="grid-cards">
              {pranks
                .filter((prank) => prank.category === category)
                .map((prank) => (
                  <Link
                    key={prank.id}
                    to={prank.to}
                    data-testid={`open-${prank.id}`}
                    className="prank-card"
                  >
                    <span className="idx">
                      {String((order.get(prank.id) ?? 0) + 1).padStart(2, '0')}
                    </span>
                    <Mark id={prank.id} />
                    <span className="name">{prank.name}</span>
                  </Link>
                ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  )
}

function Mark({ id }: { id: string }) {
  return (
    <svg className="mark" viewBox="0 0 36 36" aria-hidden="true">
      {marks[id] ?? null}
    </svg>
  )
}

const marks: Record<string, ReactNode> = {
  teams: (
    <>
      <rect x="5" y="13" width="16" height="14" />
      <rect x="15" y="7" width="16" height="14" />
    </>
  ),
  skarmdump: (
    <>
      <rect x="7" y="8" width="22" height="18" />
      <path d="M7 16h7M22 26h7M22 8v7h7" />
    </>
  ),
  uppdatering: (
    <>
      <path d="M18 8a10 10 0 1 1-6.5 2.5" />
      <path d="M8 6v7h7" />
    </>
  ),
  stang: (
    <>
      <rect x="8" y="8" width="20" height="20" />
      <path d="M14 14l8 8M22 14l-8 8" />
    </>
  ),
  jumpscare: (
    <>
      <circle cx="18" cy="18" r="11" />
      <path d="M18 12v8M18 24.2v.6" />
    </>
  ),
  hejaklacken: (
    <>
      <circle cx="18" cy="8" r="3" />
      <path d="M18 11v8M18 15L9 9M18 15l9-6M13 28l5-9 5 9" />
    </>
  ),
  ljudboard: (
    <>
      <path d="M7 15h4l6-6v18l-6-6H7z" />
      <path d="M23 13v10M27 10v16" />
    </>
  ),
  fonster: (
    <>
      <rect x="4" y="11" width="18" height="15" />
      <rect x="14" y="6" width="18" height="15" />
    </>
  ),
  pushnotis: (
    <>
      <path d="M11 16a7 7 0 0 1 14 0c0 4 1.2 5.5 1.2 5.5H9.8S11 20 11 16z" />
      <path d="M15.5 25.5h5" />
    </>
  ),
}
