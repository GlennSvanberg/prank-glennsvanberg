import {
  chatRemoteActions,
  hejaRemoteActions,
  screenshotRemoteActions,
  stangRemoteActions,
  updateRemoteActions,
} from '../remote/catalog'
import type { RemoteAction } from '../remote/types'

export type PrankRoute =
  | '/skarmdump'
  | '/chatt'
  | '/uppdatering'
  | '/stang'
  | '/hejaklacken'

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
  { id: 'chatt', to: '/chatt', name: 'Chatt', category: 'Chatt', remote: chatRemoteActions },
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
    id: 'hejaklacken',
    to: '/hejaklacken',
    name: 'Hejaklacken',
    category: 'Rummet',
    remote: hejaRemoteActions,
  },
]

export const prankCategories = ['Chatt', 'Skärm', 'Rummet'] as const
