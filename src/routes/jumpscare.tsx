import { createFileRoute } from '@tanstack/react-router'

import { JumpscarePrank } from '../pranks/jumpscare/JumpscarePrank'

export const Route = createFileRoute('/jumpscare')({
  component: JumpscarePrank,
  head: () => ({
    meta: [{ title: 'Jumpscare – Prank' }],
  }),
})
