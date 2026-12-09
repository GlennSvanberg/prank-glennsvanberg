import { createFileRoute } from '@tanstack/react-router'

import { StangPrank } from '../pranks/stang/StangPrank'

export const Route = createFileRoute('/stang')({
  component: StangPrank,
  head: () => ({ meta: [{ title: 'Stängknappen – Prank' }] }),
})
