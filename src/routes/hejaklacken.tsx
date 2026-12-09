import { createFileRoute } from '@tanstack/react-router'

import { HejaPrank } from '../pranks/hejaklacken/HejaPrank'

export const Route = createFileRoute('/hejaklacken')({
  component: HejaPrank,
  head: () => ({ meta: [{ title: 'Hejaklacken – Prank' }] }),
})
