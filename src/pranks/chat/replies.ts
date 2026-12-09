const cannedReplies = [
  'Bra. Kom ändå.',
  'Det där tar vi när du står i dörren.',
  'Jag vidarebefordrar det till kaffemaskinen.',
  'Haha. Nej.',
  'Kan du svara med en banan i handen?',
  'Jag låtsas att jag inte läste det.',
  'Perfekt, då gör vi tvärtom.',
  'Noterat. Jag glömmer det med flit.',
  'Du låter som någon som inte har med sig banan.',
  'Okej. Jag nickar åt det här i efterhand.',
]

export function pickReply(previous: string | null) {
  const choices = cannedReplies.filter((line) => line !== previous)
  return choices[Math.floor(Math.random() * choices.length)] ?? cannedReplies[0]
}
