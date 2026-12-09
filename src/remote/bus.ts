import type { CommandMessage } from './types'

type Listener = (command: CommandMessage) => void

const listeners = new Set<Listener>()

export function publishCommand(command: CommandMessage) {
  for (const listener of listeners) listener(command)
}

export function subscribeCommands(listener: Listener) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
