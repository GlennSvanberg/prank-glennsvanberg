import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/pushnotis/visas')({
  validateSearch: (search: Record<string, unknown>) => ({
    till: search.till === 'rickroll' || search.till === 'pranked' ? search.till : '',
  }),
  component: Reveal,
  head: () => ({
    meta: [{ title: 'Prank' }],
  }),
})

function Reveal() {
  const { till } = Route.useSearch()
  if (till === 'rickroll') {
    return (
      <main className="grid min-h-screen place-items-center bg-black">
        <iframe
          title="En sång"
          className="h-[60vh] w-[90vw] max-w-3xl"
          src="https://www.youtube.com/embed/dQw4w9WgXcQ?autoplay=1"
          allow="autoplay"
        />
      </main>
    )
  }
  return (
    <main className="grid min-h-screen place-items-center bg-[#fffdf8] px-6 text-center">
      <p className="text-4xl font-semibold">Du blev prankad</p>
    </main>
  )
}
