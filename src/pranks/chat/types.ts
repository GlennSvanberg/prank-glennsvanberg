export type ChatLine = {
  text: string
  delayMs?: number
}

export type HistoryItem = {
  from: 'them' | 'me'
  text: string
  /** Optional stamp such as "igår 16:42" or "mån 09:15". */
  when?: string
}

export type ChatScript = {
  id: string
  sender: string
  title?: string
  /** Messages already on screen when the prank starts. */
  history?: HistoryItem[]
  /** Lines that arrive after the first mouse move. */
  messages: ChatLine[]
}

export type ShownMessage = {
  id: string
  from: 'them' | 'me'
  text: string
  time: string
  dayKey: string
  dayLabel: string
}
