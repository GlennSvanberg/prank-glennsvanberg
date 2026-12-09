import { createFileRoute } from '@tanstack/react-router'

import { ChatPrank } from '../pranks/chat/ChatPrank'

export const Route = createFileRoute('/teams')({
  component: ChatPrank,
  head: () => ({
    meta: [{ title: 'Teams – Prank' }],
  }),
})
