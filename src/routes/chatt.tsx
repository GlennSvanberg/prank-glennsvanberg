import { createFileRoute, redirect } from '@tanstack/react-router'

export const Route = createFileRoute('/chatt')({
  beforeLoad: () => {
    throw redirect({ to: '/teams' })
  },
})
