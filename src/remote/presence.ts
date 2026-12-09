export type VictimMode = 'background' | 'foreground'

export type Presence = {
  mode: VictimMode
  pip: boolean
}

let current: Presence = { mode: 'foreground', pip: false }
const listeners = new Set<() => void>()

export function getPresence() {
  return current
}

export function setPresence(next: Presence) {
  if (next.mode === current.mode && next.pip === current.pip) return
  current = next
  for (const listener of listeners) listener()
}

export function subscribePresence(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
