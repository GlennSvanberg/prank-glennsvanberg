export type ChatScript = {
  id: string
  name: string
  blurb: string
  lines: string[]
}

export const chatScripts: ChatScript[] = [
  {
    id: 'banan',
    name: 'Bananen',
    blurb: 'Chefen ber dig komma in. Sedan handlar det om frukt.',
    lines: [
      'Kan du komma in på mitt kontor?',
      'Ta med en banan.',
      'Nej, en omogen.',
      'Den ska vara gul, men inte för gul.',
      'Håll den som ett diplom.',
      'Jag förklarar när du kommer.',
      'Vänta. Ta med två. Den ena är till kaffemaskinen.',
    ],
  },
  {
    id: 'kaffe',
    name: 'Kaffemaskinen',
    blurb: 'Ett allvarligt möte om en maskin som svarar på mejl.',
    lines: [
      'Har du fem minuter?',
      'Vi behöver prata om kaffemaskinen.',
      'Den har börjat svara på mejl.',
      'Den avböjde mitt möte.',
      'Den skrev "upptagen med att brygga".',
      'Kan du medla?',
      'Den bad om en löneförhandling.',
    ],
  },
  {
    id: 'möte',
    name: 'Måndagsmötet',
    blurb: 'Du ska presentera. Slidesen är tomma. Du är slide tre.',
    lines: [
      'Viktigt inför mötet.',
      'Du ska presentera.',
      'Ämnet är "varför det här mötet finns".',
      'Jag har gjort 40 slides.',
      'De är tomma, så det känns modernt.',
      'Du är slide tre.',
      'Slide tre är bara ditt namn och en banan.',
    ],
  },
]

export const cannedReplies = [
  'Bra. Kom ändå.',
  'Det där tar vi när du står i dörren.',
  'Jag vidarebefordrar det till kaffemaskinen.',
  'Haha. Nej.',
  'Kan du svara med en banan i handen?',
  'Jag låtsas att jag inte läste det.',
  'Perfekt, då gör vi tvärtom.',
  'Noterat. Jag glömmer det med flit.',
  'Du låter som någon som inte har med sig banan.',
  'Vi tar det på en promenad. Inomhus. På mitt kontor.',
  'Okej. Jag nickar åt det här i efterhand.',
  'Det var modigt. Fel, men modigt.',
]

export function pickReply(previous: string | null) {
  const choices = cannedReplies.filter((line) => line !== previous)
  return choices[Math.floor(Math.random() * choices.length)] ?? cannedReplies[0]
}
