import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/api/vapid')({
  server: {
    handlers: {
      GET: () => {
        const publicKey = process.env.VAPID_PUBLIC_KEY
        if (!publicKey) {
          return Response.json({ error: 'VAPID_PUBLIC_KEY saknas' }, { status: 503 })
        }
        return Response.json({ publicKey })
      },
    },
  },
})
