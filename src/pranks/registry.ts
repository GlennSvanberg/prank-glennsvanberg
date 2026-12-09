export type PrankRoute = '/skarmdump' | '/chatt' | '/uppdatering'

export type PrankDefinition = {
  id: string
  to: PrankRoute
  name: string
  tagline: string
  description: string
}

/**
 * Add a card on the home page by appending to this list and creating a
 * matching route. See README.
 */
export const pranks: PrankDefinition[] = [
  {
    id: 'skarmdump',
    to: '/skarmdump',
    name: 'Skärmdump',
    tagline: 'Skrivbordet som inte tål att man klickar',
    description:
      'Klistra in kollegans riktiga skrivbord. När de klickar smälter det, spricker eller exploderar.',
  },
  {
    id: 'chatt',
    to: '/chatt',
    name: 'Chatt',
    tagline: 'Chefen skriver. Det eskalerar.',
    description:
      'En fejkad chatt, tydligt utan inloggning. Meddelanden trillar in när musen rör sig, och svaren är påhittade.',
  },
  {
    id: 'uppdatering',
    to: '/uppdatering',
    name: 'Uppdatering',
    tagline: '99% i all evighet',
    description:
      'En uppdateringsskärm som kryper framåt, fastnar, backar och ibland byter till en blåskärm.',
  },
]
