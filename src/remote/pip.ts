import { getPresence, setPresence } from './presence'

type PipApi = {
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>
  window: Window | null
}

export function pipSupported() {
  return 'documentPictureInPicture' in document
}

function api(): PipApi | null {
  if (!pipSupported()) return null
  return (document as Document & { documentPictureInPicture?: PipApi }).documentPictureInPicture ?? null
}

let pipWindow: Window | null = null
let skin = 'idle'
let note = ''

export function pipIsOpen() {
  return pipWindow !== null && !pipWindow.closed
}

const skins: Record<string, { title: string; width: number; height: number; html: (text: string) => string }> = {
  idle: {
    title: 'Windows Update',
    width: 220,
    height: 36,
    html: () =>
      '<body style="margin:0;background:#3a3a3a;color:#cfcfcf;font:12px Segoe UI,sans-serif;display:flex;align-items:center;height:100vh;padding:0 10px">Windows Update</body>',
  },
  teams: {
    title: 'Microsoft Teams',
    width: 340,
    height: 92,
    html: () =>
      '<body style="margin:0;background:#1f1f1f;color:#fff;font:14px Segoe UI,sans-serif;display:flex;gap:10px;align-items:center;padding:12px"><div style="width:36px;height:36px;border-radius:50%;background:#5b5fc7;display:grid;place-items:center;font-weight:700">C</div><div><div style="font-size:12px;opacity:.7">Chefen</div><div>Kan du komma in till mig?</div></div></body>',
  },
  sticky: {
    title: 'Anteckning',
    width: 240,
    height: 180,
    html: (text) =>
      `<body style="margin:0;background:#fff3a1;color:#3a3208;font:16px Segoe UI,sans-serif;padding:14px;white-space:pre-wrap">${escapeHtml(text || 'Glöm inte.')}</body>`,
  },
  update: {
    title: 'Windows Update',
    width: 320,
    height: 110,
    html: () =>
      '<body style="margin:0;background:#f3f3f3;color:#1a1a1a;font:14px Segoe UI,sans-serif;padding:16px"><b>Windows Update</b><div style="margin-top:8px">Startar om om 5 min</div></body>',
  },
  fly: {
    title: 'Windows Update',
    width: 280,
    height: 160,
    html: () =>
      '<body style="margin:0;background:#d9d9d9;overflow:hidden"><div style="font-size:42px;animation:crawl 2.4s linear infinite">🪰</div><style>@keyframes crawl{0%{transform:translate(8px,80px) rotate(8deg)}50%{transform:translate(180px,20px) rotate(-12deg)}100%{transform:translate(8px,80px) rotate(8deg)}}</style></body>',
  },
  eyes: {
    title: 'Windows Update',
    width: 180,
    height: 140,
    html: () =>
      '<body style="margin:0;background:#111;display:grid;place-items:center;height:100vh;font-size:72px">👀</body>',
  },
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

export function skinMarkup(id: string, text = '') {
  const item = skins[id] ?? skins.idle
  return `<!doctype html><title>${item.title}</title>${item.html(text)}`
}

function paint() {
  if (!pipWindow || pipWindow.closed) return
  const item = skins[skin] ?? skins.idle
  pipWindow.document.title = item.title
  pipWindow.document.documentElement.innerHTML = `<head><title>${item.title}</title></head>${item.html(note)}`
  try {
    pipWindow.resizeTo(item.width, item.height)
  } catch {
    /* resizeTo is best-effort */
  }
}

export async function openPipWindow() {
  const pip = api()
  if (!pip) return false
  pipWindow = await pip.requestWindow({ width: 220, height: 36 })
  skin = 'idle'
  note = ''
  paint()
  setPresence({ ...getPresence(), pip: true })
  pipWindow.addEventListener('pagehide', () => {
    pipWindow = null
    setPresence({ ...getPresence(), pip: false })
  })
  return true
}

export function setPipSkin(id: string, text?: string) {
  if (text !== undefined) note = text
  skin = id
  paint()
}

export function nudgePip(dx: number, dy: number) {
  if (!pipWindow || pipWindow.closed) return
  try {
    pipWindow.moveTo(pipWindow.screenX + dx, pipWindow.screenY + dy)
  } catch {
    /* moveTo is best-effort */
  }
}

export function resizePip(grow: boolean) {
  if (!pipWindow || pipWindow.closed) return
  try {
    const width = Math.max(80, pipWindow.outerWidth + (grow ? 40 : -40))
    const height = Math.max(32, pipWindow.outerHeight + (grow ? 30 : -30))
    pipWindow.resizeTo(width, height)
  } catch {
    /* resizeTo is best-effort */
  }
}
