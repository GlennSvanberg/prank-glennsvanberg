import type { ChatScript } from '../types'

const script: ChatScript = {
  id: 'bananen',
  sender: 'Bananen',
  title: 'Tillgänglig',
  history: [
    { from: 'them', text: 'Har du en minut efter mötet?', when: 'igår 16:42' },
    { from: 'me', text: 'Ja, jag kommer förbi.', when: 'igår 16:47' },
    { from: 'them', text: 'Bra. Inget dramatiskt.', when: 'igår 16:48' },
    { from: 'me', text: 'Då tar jag kaffe med mig.', when: 'igår 16:51' },
    { from: 'them', text: 'Glöm inte att kolla mejlen först.', when: 'idag 08:05' },
  ],
  messages: [
    { text: 'Kan du komma in på mitt kontor?' },
    { text: 'Ta med en banan.' },
    { text: 'Nej, en omogen.' },
    { text: 'Den ska vara gul, men inte för gul.' },
    { text: 'Håll den som ett diplom.' },
    { text: 'Jag förklarar när du kommer.' },
    { text: 'Vänta. Ta med två. Den ena är till kaffemaskinen.' },
  ],
}

export default script
