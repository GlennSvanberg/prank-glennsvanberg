export const PUSH_APPS = [
  { id: 'teams', label: 'Teams', title: 'Anna Lindqvist' },
  { id: 'outlook', label: 'Outlook', title: 'Outlook' },
  { id: 'update', label: 'Windows Update', title: 'Windows Update' },
  { id: 'security', label: 'Windows Security', title: 'Windows-säkerhet' },
  { id: 'onedrive', label: 'OneDrive', title: 'OneDrive' },
  { id: 'calendar', label: 'Kalender', title: 'Kalender' },
  { id: 'custom', label: 'Egen', title: 'Meddelande' },
] as const

export type PushAppId = (typeof PUSH_APPS)[number]['id']

export const PUSH_PRESETS: { title: string; body: string; app: PushAppId }[] = [
  { title: 'Chefen', body: 'Har du en minut?', app: 'teams' },
  { title: 'IT', body: 'Ditt lösenord går ut om 2 min', app: 'outlook' },
  { title: 'Windows-säkerhet', body: '1 hot hittat – Banan.exe', app: 'security' },
  { title: 'Kalender', body: 'Möte om 1 min: Medarbetarsamtal', app: 'calendar' },
  { title: 'OneDrive', body: 'Synkar 14 832 foton…', app: 'onedrive' },
]

export function iconFor(app: string) {
  const known = PUSH_APPS.some((item) => item.id === app)
  return `/push/${known ? app : 'custom'}.png`
}
