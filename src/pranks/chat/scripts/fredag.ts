import type { ChatScript } from '../types'

const script: ChatScript = {
  id: 'fredag',
  sender: 'Fredag',
  title: 'Tillgänglig',
  history: [
    { from: 'them', text: 'Hinner du en sak innan du går?', when: 'igår 16:18' },
    { from: 'me', text: 'Beror på hur liten saken är.', when: 'igår 16:24' },
    { from: 'them', text: 'Liten. Typ ett utskick.', when: 'igår 16:25' },
    { from: 'me', text: 'Vi tar det imorgon bitti.', when: 'igår 16:31' },
    { from: 'them', text: 'Imorgon är idag nu.', when: 'idag 08:41' },
  ],
  messages: [
    { text: 'Snabb fråga, inte alls snabb.' },
    { text: 'Kan du ta helgens utskick?' },
    { text: 'Det är tre rader. Och en bilaga. Och en till bilaga.' },
    { text: 'Jag är redan på tåget, mentalt.' },
    { text: 'Du är bäst. Det är därför jag frågar dig.' },
  ],
}

export default script
