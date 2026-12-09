import type { ChatScript } from './types'

const modules: Record<string, { default: ChatScript }> = import.meta.glob('./scripts/*.ts', {
  eager: true,
})

export function loadChatScripts(): ChatScript[] {
  return Object.values(modules)
    .map((mod) => mod.default)
    .sort((a, b) => a.sender.localeCompare(b.sender, 'sv'))
}
