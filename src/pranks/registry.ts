import {
  chatRemoteActions,
  hejaRemoteActions,
  jumpscareRemoteActions,
  screenshotRemoteActions,
  stangRemoteActions,
  updateRemoteActions,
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
  { id: 'teams', to: '/teams', name: 'Teams', category: 'Teams', remote: chatRemoteActions },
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
  { id: 'stang', to: '/stang', name: 'Stängknappen', category: 'Skärm', remote: stangRemoteActions },
  {
    id: 'jumpscare',
    to: '/jumpscare',
    name: 'Jumpscare',
    category: 'Skärm',
    remote: jumpscareRemoteActions,
  },
  { id: 'pushnotis', to: '/pushnotis', name: 'Pushnotis', category: 'Notiser', remote: [] },
  {
    id: 'hejaklacken',
    to: '/hejaklacken',
    name: 'Hejaklacken',
    category: 'Rummet',
    remote: hejaRemoteActions,
  },
]

export const prankCategories = ['Teams', 'Skärm', 'Rummet', 'Notiser'] as const
