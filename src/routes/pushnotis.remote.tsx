import { createFileRoute } from '@tanstack/react-router'

import { PushRemote } from '../pranks/push/PushRemote'

export const Route = createFileRoute('/pushnotis/remote')({
  component: PushRemote,
  head: () => ({
    meta: [{ title: 'Skicka notis – Prank' }],
  }),
})
