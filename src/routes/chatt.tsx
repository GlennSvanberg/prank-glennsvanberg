import { createFileRoute } from '@tanstack/react-router'

import { ChatPrank } from '../pranks/chat/ChatPrank'

export const Route = createFileRoute('/chatt')({
  component: ChatPrank,
  head: () => ({
    meta: [{ title: 'Chatt – Prank' }],
  }),
})
