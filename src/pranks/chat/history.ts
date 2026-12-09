import type { HistoryItem, ShownMessage } from './types'

const WEEKDAY: Record<string, number> = {
  sön: 0,
  son: 0,
  söndag: 0,
  mån: 1,
  man: 1,
  måndag: 1,
  tis: 2,
  tisdag: 2,
  ons: 3,
  onsdag: 3,
  tor: 4,
  tors: 4,
  torsdag: 4,
  fre: 5,
  fredag: 5,
  lör: 6,
  lor: 6,
  lördag: 6,
}

const WEEKDAY_LABEL = ['Söndag', 'Måndag', 'Tisdag', 'Onsdag', 'Torsdag', 'Fredag', 'Lördag']

function dayKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

function clock(date: Date) {
  return date.toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' })
}

function startOfDay(date: Date) {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function dayLabel(date: Date, now: Date) {
  const today = startOfDay(now).getTime()
  const that = startOfDay(date).getTime()
  const diff = Math.round((today - that) / 86400000)
  if (diff === 0) return 'Idag'
  if (diff === 1) return 'Igår'
  return WEEKDAY_LABEL[date.getDay()]
}

function atTime(base: Date, hours: number, minutes: number) {
  const copy = new Date(base)
  copy.setHours(hours, minutes, 0, 0)
  return copy
}

function parseWhen(raw: string, now: Date) {
  const text = raw.trim().toLowerCase()
  const time = text.match(/(\d{1,2})[.:](\d{2})/)
  const hours = time ? Number(time[1]) : 9
  const minutes = time ? Number(time[2]) : 0
  const word = text.replace(/(\d{1,2})[.:](\d{2})/, '').trim()
  if (word.startsWith('igår') || word.startsWith('igar')) {
    const date = atTime(now, hours, minutes)
    date.setDate(date.getDate() - 1)
    return date
  }
  if (word.startsWith('idag')) return atTime(now, hours, minutes)
  if (word in WEEKDAY) {
    const weekday = WEEKDAY[word]
    const date = atTime(now, hours, minutes)
    const delta = (date.getDay() - weekday + 7) % 7
    date.setDate(date.getDate() - delta)
    if (date.getTime() > now.getTime()) date.setDate(date.getDate() - 7)
    return date
  }
  return atTime(now, hours, minutes)
}

export function formatHistory(items: HistoryItem[]) {
  return items
    .map((item) => {
      const who = item.from === 'me' ? '> ' : ''
      const when = item.when ? `[${item.when}] ` : ''
      return `${who}${when}${item.text}`
    })
    .join('\n')
}

export function parseHistory(raw: string, now = new Date()): ShownMessage[] {
  const rows = raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => {
      let from: 'them' | 'me' = 'them'
      let rest = line
      if (rest.startsWith('>')) {
        from = 'me'
        rest = rest.slice(1).trim()
      }
      const stamp = rest.match(/^\[([^\]]+)\]\s*(.*)$/)
      const when = stamp ? stamp[1] : null
      const text = stamp ? stamp[2] : rest
      return { from, text, when, index }
    })
    .filter((row) => row.text.length > 0)

  const dated = rows.map((row) => ({
    ...row,
    date: row.when ? parseWhen(row.when, now) : null,
  }))
  const missing = dated.filter((row) => row.date === null)
  if (missing.length > 0) {
    const end = now.getTime() - 4 * 60 * 1000
    const morning = new Date(now)
    morning.setHours(8, 10, 0, 0)
    const start = Math.min(morning.getTime(), end - Math.max(missing.length - 1, 1) * 6 * 60 * 1000)
    const step = missing.length === 1 ? 0 : (end - start) / (missing.length - 1)
    missing.forEach((row, index) => {
      row.date = new Date(start + step * index)
    })
  }

  const ready = dated.flatMap((row) => {
    if (!row.date) return []
    return [{ ...row, date: row.date }]
  })
  ready.sort((a, b) => a.date.getTime() - b.date.getTime() || a.index - b.index)
  return ready.map((row) => ({
    id: `h-${row.index}`,
    from: row.from,
    text: row.text,
    time: clock(row.date),
    dayKey: dayKey(row.date),
    dayLabel: dayLabel(row.date, now),
  }))
}
