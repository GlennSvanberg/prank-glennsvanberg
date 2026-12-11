import { createFileRoute } from '@tanstack/react-router'

import { TypistPrank } from '../pranks/fjarr/RemotePrank'

export const Route = createFileRoute('/spokskrivare')({
  component: TypistPrank,
  head: () => ({
    meta: [{ title: 'Spökskrivare – Prank' }],
  }),
})
