import type { ChatScript } from '../types'

const script: ChatScript = {
  id: 'skrivaren',
  sender: 'Skrivaren',
  title: 'Tillgänglig',
  history: [
    { from: 'them', text: 'Skrivaren åt upp utskriften igen.', when: 'igår 15:06' },
    { from: 'me', text: 'Vilken? Den vid fönstret?', when: 'igår 15:11' },
    { from: 'them', text: 'Ja. Den blinkade rött och såg nöjd ut.', when: 'igår 15:12' },
    { from: 'me', text: 'Jag startade om den igår.', when: 'igår 15:20' },
    { from: 'them', text: 'Den minns det. Och den är arg.', when: 'idag 08:22' },
  ],
  messages: [
    { text: 'Skrivaren blinkar rött igen.' },
    { text: 'Den har papper. Den ljuger.' },
    { text: 'Jag har gett den en post-it där det står "snälla".' },
    { text: 'Den skrev ut post-it-lappen.' },
    { text: 'Kan du komma och titta allvarligt på den?' },
  ],
}

export default script
