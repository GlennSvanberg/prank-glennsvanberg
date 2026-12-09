import type { ChatScript } from '../types'

const script: ChatScript = {
  id: 'kaffemaskinen',
  sender: 'Kaffemaskinen',
  title: 'Upptagen',
  history: [
    { from: 'them', text: 'Maskinen lät konstigt i morse.', when: 'igår 11:10' },
    { from: 'me', text: 'Den gjorde det hos mig också.', when: 'igår 11:14' },
    { from: 'them', text: 'Jag gav den en kopp. Den blev inte glad.', when: 'igår 11:16' },
    { from: 'me', text: 'Vi tar det imorgon.', when: 'igår 14:02' },
    { from: 'them', text: 'Den har svarat på mitt mejl igen.', when: 'idag 07:48' },
  ],
  messages: [
    { text: 'Har du fem minuter?' },
    { text: 'Vi behöver prata om kaffemaskinen.' },
    { text: 'Den har börjat svara på mejl.' },
    { text: 'Den avböjde mitt möte.' },
    { text: 'Den skrev "upptagen med att brygga".' },
    { text: 'Kan du medla?' },
    { text: 'Den bad om en löneförhandling.' },
  ],
}

export default script
