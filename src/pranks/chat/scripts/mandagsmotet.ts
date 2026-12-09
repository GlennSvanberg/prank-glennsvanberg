import type { ChatScript } from '../types'

const script: ChatScript = {
  id: 'mandagsmotet',
  sender: 'Måndagsmötet',
  title: 'I ett möte',
  history: [
    { from: 'them', text: 'Du är med på mötet va?', when: 'mån 08:40' },
    { from: 'me', text: 'Ja. Har vi en agenda?', when: 'mån 08:44' },
    { from: 'them', text: 'Du är agendan.', when: 'mån 08:46' },
    { from: 'me', text: 'Det låter tunt.', when: 'mån 08:50' },
    { from: 'them', text: 'Jag skickar slidesen. De är tomma.', when: 'idag 09:02' },
  ],
  messages: [
    { text: 'Viktigt inför mötet.' },
    { text: 'Du ska presentera.' },
    { text: 'Ämnet är "varför det här mötet finns".' },
    { text: 'Jag har gjort 40 slides.' },
    { text: 'De är tomma, så det känns modernt.' },
    { text: 'Du är slide tre.' },
    { text: 'Slide tre är bara ditt namn och en banan.' },
  ],
}

export default script
