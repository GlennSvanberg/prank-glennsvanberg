type FullscreenTarget = {
  requestFullscreen?: () => Promise<void> | void
  webkitRequestFullscreen?: () => void
}

/** Fullscreen is optional. A throw or a rejected promise must not stall the prank. */
export function requestFullscreenSafe(
  doc:
    | {
        fullscreenElement?: unknown
        documentElement?: FullscreenTarget | null
      }
    | null
    | undefined,
) {
  const element = doc?.documentElement
  if (!element || doc.fullscreenElement) return
  try {
    if (typeof element.requestFullscreen === 'function') {
      const pending = element.requestFullscreen()
      if (pending && typeof pending.catch === 'function')
        void pending.catch(() => undefined)
      return
    }
    element.webkitRequestFullscreen?.()
  } catch {
    /* desktop Chrome accepts this; Android often refuses it */
  }
}
