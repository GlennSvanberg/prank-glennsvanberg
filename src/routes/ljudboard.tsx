import { createFileRoute } from '@tanstack/react-router'

import { LjudboardPrank } from '../pranks/fjarr/RemotePrank'

export const Route = createFileRoute('/ljudboard')({
  component: LjudboardPrank,
  head: () => ({
    meta: [{ title: 'Ljudboard – Prank' }],
  }),
})
