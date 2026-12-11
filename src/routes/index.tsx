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
      <div className="mx-auto max-w-6xl px-6 py-16 sm:px-10 sm:py-20">
        <h1 className="text-6xl font-semibold tracking-tight sm:text-7xl">
          Prank
        </h1>
        {prankCategories.map((category) => (
          <section key={category} className="mt-14">
            <h2 className="text-xs font-semibold tracking-[0.22em] text-amber uppercase">
              {category}
            </h2>
            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pranks
                .filter((prank) => prank.category === category)
                .map((prank) => (
                  <Link
                    key={prank.id}
                    to={prank.to}
                    data-testid={`open-${prank.id}`}
                    className="home-card flex min-h-28 items-center rounded-3xl border px-6 py-7 text-2xl font-semibold sm:text-3xl"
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
