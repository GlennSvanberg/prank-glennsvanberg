import { createFileRoute } from '@tanstack/react-router'

import { UpdatePrank } from '../pranks/update/UpdatePrank'

export const Route = createFileRoute('/uppdatering')({
  component: UpdatePrank,
  head: () => ({
    meta: [{ title: 'Uppdatering – Prank' }],
  }),
})
