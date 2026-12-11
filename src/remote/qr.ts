import { create, toString } from 'qrcode'
import type { QRCodeSegment } from 'qrcode'

const ALPHANUMERIC = /^[0-9A-Z $%*+\-./:]+$/

function segments(text: string): string | QRCodeSegment[] {
  const hash = text.indexOf('#')
  const payload = hash >= 0 ? text.slice(hash + 1) : ''
  if (!payload || !ALPHANUMERIC.test(payload)) return text
  return [
    { data: new TextEncoder().encode(text.slice(0, hash + 1)), mode: 'byte' },
    { data: payload, mode: 'alphanumeric' },
  ]
}

/** Black on white, four-module quiet zone. `size` is the CSS box that keeps modules at least 4px. */
export async function renderQr(text: string, errorCorrectionLevel: 'L' | 'M') {
  const data = segments(text)
  const symbol = create(data, { errorCorrectionLevel })
  const svg = await toString(data, {
    type: 'svg',
    margin: 4,
    errorCorrectionLevel,
    color: { dark: '#000000', light: '#ffffff' },
  })
  const modules = symbol.modules.size
  return {
    src: `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`,
    version: symbol.version,
    modules,
    size: Math.max(280, (modules + 8) * 4),
  }
}
