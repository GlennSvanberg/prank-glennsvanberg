import { createFileRoute } from '@tanstack/react-router'

import { ScreenshotPrank } from '../pranks/screenshot/ScreenshotPrank'

export const Route = createFileRoute('/skarmdump')({
  component: ScreenshotPrank,
  head: () => ({
    meta: [{ title: 'Skärmdump – Prank' }],
  }),
})
