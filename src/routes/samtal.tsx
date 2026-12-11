import { createFileRoute } from '@tanstack/react-router'

import { CallPrank } from '../pranks/fjarr/RemotePrank'

export const Route = createFileRoute('/samtal')({
  component: CallPrank,
  head: () => ({
    meta: [{ title: 'Falskt Teams-samtal – Prank' }],
  }),
})
