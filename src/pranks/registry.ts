import {
  callActions,
  chatRemoteActions,
  hejaRemoteActions,
  jumpscareRemoteActions,
  ljudboardActions,
  sabotageActions,
  screenshotRemoteActions,
  stangRemoteActions,
  typistActions,
  updateRemoteActions,
  windowActions,
} from '../remote/catalog'
import type { RemoteAction } from '../remote/types'

export type PrankRoute =
  | '/skarmdump'
  | '/teams'
  | '/uppdatering'
  | '/stang'
  | '/hejaklacken'
  | '/jumpscare'
  | '/pushnotis'
  | '/ljudboard'
  | '/skarmsabotage'
  | '/spokskrivare'
  | '/samtal'
  | '/fonster'

export type PrankDefinition = {
  id: string
  to: PrankRoute
  name: string
  category: string
  /** Buttons the phone shows while this prank is running. */
  remote: RemoteAction[]
}

/** Home page order. Cards only show the short name. */
export const pranks: PrankDefinition[] = [
  {
    id: 'teams',
    to: '/teams',
    name: 'Teams',
    category: 'Teams',
    remote: chatRemoteActions,
  },
  {
    id: 'skarmdump',
    to: '/skarmdump',
    name: 'Skärmdump',
    category: 'Skärm',
    remote: screenshotRemoteActions,
  },
  {
    id: 'uppdatering',
    to: '/uppdatering',
    name: 'Uppdatering',
    category: 'Skärm',
    remote: updateRemoteActions,
  },
  {
    id: 'stang',
    to: '/stang',
    name: 'Stängknappen',
    category: 'Skärm',
    remote: stangRemoteActions,
  },
  {
    id: 'jumpscare',
    to: '/jumpscare',
    name: 'Jumpscare',
    category: 'Skärm',
    remote: jumpscareRemoteActions,
  },
  {
    id: 'pushnotis',
    to: '/pushnotis',
    name: 'Pushnotis',
    category: 'Notiser',
    remote: [],
  },
  {
    id: 'hejaklacken',
    to: '/hejaklacken',
    name: 'Hejaklacken',
    category: 'Rummet',
    remote: hejaRemoteActions,
  },
  {
    id: 'ljudboard',
    to: '/ljudboard',
    name: 'Ljudboard',
    category: 'Fjärrstyrning',
    remote: ljudboardActions,
  },
  {
    id: 'skarmsabotage',
    to: '/skarmsabotage',
    name: 'Skärmsabotage',
    category: 'Fjärrstyrning',
    remote: sabotageActions,
  },
  {
    id: 'spokskrivare',
    to: '/spokskrivare',
    name: 'Spökskrivare',
    category: 'Fjärrstyrning',
    remote: typistActions,
  },
  {
    id: 'samtal',
    to: '/samtal',
    name: 'Falskt Teams-samtal',
    category: 'Fjärrstyrning',
    remote: callActions,
  },
  {
    id: 'fonster',
    to: '/fonster',
    name: 'Flytande fönster',
    category: 'Fjärrstyrning',
    remote: windowActions,
  },
]

export const prankCategories = [
  'Teams',
  'Skärm',
  'Rummet',
  'Notiser',
  'Fjärrstyrning',
] as const
