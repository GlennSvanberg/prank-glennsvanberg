import { createFileRoute } from '@tanstack/react-router'

import { SabotagePrank } from '../pranks/fjarr/RemotePrank'

export const Route = createFileRoute('/skarmsabotage')({
  component: SabotagePrank,
  head: () => ({
    meta: [{ title: 'Skärmsabotage – Prank' }],
  }),
})
