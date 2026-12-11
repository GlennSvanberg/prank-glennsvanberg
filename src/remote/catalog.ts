import { soundboard } from './sounds'
import type { RemoteAction } from './types'

const background = 'background' as const
const foreground = 'foreground' as const
const pip = 'pip' as const

export const backgroundActions: RemoteAction[] = [
  ...soundboard.map((sound) => ({
    id: `sound:${sound.id}`,
    label: sound.label,
    mode: background,
  })),
  { id: 'say', label: 'Säg text', input: 'text', mode: background },
  { id: 'notify', label: 'OS-notis', input: 'text', mode: background },
]

export const foregroundActions: RemoteAction[] = [
  { id: 'cursor', label: 'Spökpekare', input: 'pad', mode: foreground },
  {
    id: 'typist',
    label: 'Skriv i Anteckningar',
    input: 'text',
    mode: foreground,
  },
  { id: 'fly', label: 'Fluga', input: 'stick', mode: foreground },
  { id: 'tilt', label: 'Luta 1°', mode: foreground },
  { id: 'pixel', label: 'Död pixel', mode: foreground },
  { id: 'dim', label: 'Dimma', mode: foreground },
  { id: 'shake', label: 'Jordbävning', mode: foreground },
  { id: 'invert', label: 'Invertera', mode: foreground },
  { id: 'upside', label: 'Upp och ner', mode: foreground },
  { id: 'battery', label: 'Batteri tar slut', mode: foreground },
  { id: 'call', label: 'Teams-samtal', input: 'text', mode: foreground },
  { id: 'fake-toast', label: 'Fejkad notis', input: 'text', mode: foreground },
]

export const pipActions: RemoteAction[] = [
  { id: 'pip:idle', label: 'Viloläge', mode: pip },
  { id: 'pip:teams', label: 'Teams-ruta', mode: pip },
  { id: 'pip:sticky', label: 'Lapp', input: 'text', mode: pip },
  { id: 'pip:update', label: 'Omstart 5 min', mode: pip },
  { id: 'pip:fly', label: 'Fluga i rutan', mode: pip },
  { id: 'pip:eyes', label: 'Ögon', mode: pip },
  { id: 'pip:grow', label: 'Större', mode: pip },
  { id: 'pip:shrink', label: 'Mindre', mode: pip },
  { id: 'pip:left', label: 'Flytta vänster', mode: pip },
  { id: 'pip:right', label: 'Flytta höger', mode: pip },
  { id: 'pip:up', label: 'Flytta upp', mode: pip },
  { id: 'pip:down', label: 'Flytta ner', mode: pip },
]

export const chatRemoteActions: RemoteAction[] = [
  { id: 'next', label: 'Nästa meddelande', mode: foreground },
  { id: 'custom', label: 'Eget meddelande', input: 'text', mode: foreground },
  {
    id: 'history',
    label: 'Lägg i historiken',
    input: 'text',
    mode: foreground,
  },
  { id: 'typing', label: 'Skriver…', input: 'toggle', mode: foreground },
]

export const screenshotRemoteActions: RemoteAction[] = [
  { id: 'fire', label: 'Utlös nu', mode: foreground },
  { id: 'melt', label: 'Smält nu', mode: foreground },
  { id: 'crack', label: 'Sprick nu', mode: foreground },
  { id: 'explode', label: 'Explodera nu', mode: foreground },
  { id: 'reset', label: 'Återställ', mode: foreground },
]

export const updateRemoteActions: RemoteAction[] = [
  { id: 'fire', label: 'Utlös nu', mode: foreground },
  { id: 'percent99', label: 'Hoppa till 99 %', mode: foreground },
  { id: 'bsod', label: 'BSOD nu', mode: foreground },
  { id: 'restart', label: 'Starta om', mode: foreground },
]

export const stangRemoteActions: RemoteAction[] = [
  { id: 'move', label: 'Flytta knappen', mode: foreground },
  { id: 'freeze', label: 'Frys (klickbar 2 s)', mode: foreground },
]

export const jumpscareRemoteActions: RemoteAction[] = [
  { id: 'scare', label: 'Jumpscare nu', mode: foreground },
]

export const hejaRemoteActions: RemoteAction[] = [
  { id: 'play:applause', label: 'Applåd', mode: background },
  { id: 'play:bell', label: 'Skolklocka', mode: background },
  { id: 'play:aww', label: 'Aww', mode: background },
  { id: 'play:yawn', label: 'Gäsp', mode: background },
  { id: 'play:laugh', label: 'Skrattspår', mode: background },
  { id: 'play:fanfare', label: 'Fanfar', mode: background },
  { id: 'play:prosit', label: 'Prosit', mode: background },
  { id: 'play:knock', label: 'Knackning', mode: background },
  {
    id: 'trigger:arms-up',
    label: 'Båda armarna',
    input: 'toggle',
    value: true,
    mode: background,
  },
  {
    id: 'trigger:one-hand',
    label: 'En hand',
    input: 'toggle',
    value: true,
    mode: background,
  },
  {
    id: 'trigger:head',
    label: 'Händer på huvudet',
    input: 'toggle',
    value: true,
    mode: background,
  },
  {
    id: 'trigger:yawn',
    label: 'Gäspning',
    input: 'toggle',
    value: true,
    mode: background,
  },
  {
    id: 'trigger:smile',
    label: 'Leende',
    input: 'toggle',
    value: true,
    mode: background,
  },
  {
    id: 'trigger:leave',
    label: 'Lämnar stolen',
    input: 'toggle',
    value: false,
    mode: background,
  },
  {
    id: 'trigger:cough',
    label: 'Hosta',
    input: 'toggle',
    value: false,
    mode: background,
  },
  {
    id: 'trigger:silence',
    label: 'Tystnad',
    input: 'toggle',
    value: false,
    mode: background,
  },
]

export const exitAction: RemoteAction = {
  id: 'exit',
  label: 'Avsluta prank',
  mode: 'always',
}

const sabotageIds = new Set([
  'cursor',
  'fly',
  'tilt',
  'pixel',
  'dim',
  'shake',
  'invert',
  'upside',
  'battery',
])

export const ljudboardActions: RemoteAction[] = backgroundActions

export const sabotageActions: RemoteAction[] = [
  ...foregroundActions.filter((action) => sabotageIds.has(action.id)),
  { id: 'reset', label: 'Återställ', mode: foreground },
]

export const typistActions: RemoteAction[] = [
  { id: 'typist', label: 'Skriv', input: 'text', mode: foreground },
  { id: 'reset', label: 'Återställ', mode: foreground },
]

export const callActions: RemoteAction[] = [
  { id: 'call', label: 'Teams-samtal', input: 'text', mode: foreground },
  { id: 'fake-toast', label: 'Fejkad notis', input: 'text', mode: foreground },
  { id: 'reset', label: 'Återställ', mode: foreground },
]

export const windowActions: RemoteAction[] = pipActions
