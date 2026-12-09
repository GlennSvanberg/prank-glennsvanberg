export type ChatLine = {
  text: string
  delayMs?: number
}

export type ChatScript = {
  id: string
  sender: string
  title?: string
  lines: ChatLine[]
}
