import { unlockAudio } from './audio.ts'
import { requestFullscreenSafe } from './fullscreen.ts'

export type WakeSentinel = { release: () => Promise<void> }

export type ArmDeps = {
  unlock: () => void
  fullscreen: () => void
  wake: () => Promise<WakeSentinel | null>
}

export function requestWakeLock(): Promise<WakeSentinel | null> {
  if (typeof navigator === 'undefined' || !('wakeLock' in navigator))
    return Promise.resolve(null)
  return navigator.wakeLock
    .request('screen')
    .then((lock) => lock)
    .catch(() => null)
}

function browserDeps(): ArmDeps {
  return {
    unlock: () => {
      void unlockAudio()
    },
    fullscreen: () => {
      requestFullscreenSafe(typeof document === 'undefined' ? null : document)
    },
    wake: requestWakeLock,
  }
}

/**
 * Audio is unlocked first, while the user activation is still intact.
 * Fullscreen runs after that and is allowed to fail.
 */
export function armPrankEnvironment(
  lockRef: { current: WakeSentinel | null },
  options?: { fullscreen?: boolean },
  deps: ArmDeps = browserDeps(),
) {
  try {
    deps.unlock()
  } catch {
    /* the picture still runs */
  }
  if (options?.fullscreen !== false) {
    try {
      deps.fullscreen()
    } catch {
      /* fullscreen is optional */
    }
  }
  try {
    void deps.wake().then((lock) => {
      lockRef.current = lock
    })
  } catch {
    /* wake lock is optional */
  }
}
