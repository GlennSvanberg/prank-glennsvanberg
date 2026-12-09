import { Link, createFileRoute } from '@tanstack/react-router'

import { prankCategories, pranks } from '../pranks/registry'

export const Route = createFileRoute('/')({
  component: Home,
  head: () => ({
    meta: [{ title: 'Prank' }],
  }),
})

function Home() {
  return (
    <main className="home-shell min-h-screen">
      <div className="mx-auto max-w-3xl px-6 py-14">
        <h1 className="text-5xl font-semibold tracking-tight">Prank</h1>
        {prankCategories.map((category) => (
          <section key={category} className="mt-10">
            <h2 className="text-xs font-semibold tracking-[0.2em] text-amber uppercase">
              {category}
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {pranks
                .filter((prank) => prank.category === category)
                .map((prank) => (
                  <Link
                    key={prank.id}
                    to={prank.to}
                    data-testid={`open-${prank.id}`}
                    className="home-card rounded-2xl border px-5 py-6 text-2xl font-semibold"
                  >
                    {prank.name}
                  </Link>
                ))}
            </div>
          </section>
        ))}
      </div>
    </main>
  )
}
