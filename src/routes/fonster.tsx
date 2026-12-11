import { createFileRoute } from '@tanstack/react-router'

import { WindowPrank } from '../pranks/fjarr/RemotePrank'

export const Route = createFileRoute('/fonster')({
  component: WindowPrank,
  head: () => ({
    meta: [{ title: 'Flytande fönster – Prank' }],
  }),
})
