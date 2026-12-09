import { createFileRoute } from '@tanstack/react-router'

import { PushPrank } from '../pranks/push/PushPrank'

export const Route = createFileRoute('/pushnotis')({
  component: PushPrank,
  head: () => ({
    meta: [{ title: 'Pushnotis – Prank' }],
  }),
})
