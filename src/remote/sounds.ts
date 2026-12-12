import { keepAudioAlive } from '../pranks/audio.ts'
import { playSample, preloadSample } from '../pranks/samples.ts'

export { keepAudioAlive }

/**
 * Soundboard clips are real recordings in public/sounds/board/.
 * "Nej nej nej" stays on speech synthesis. Nothing here is sampled
 * from Windows or Teams.
 */

export const soundboard = [
  { id: 'fart-1', label: 'Fis' },
  { id: 'fart-2', label: 'Fis till' },
  { id: 'fart-3', label: 'Lång fis' },
  { id: 'burp', label: 'Rap' },
  { id: 'yawn', label: 'Gäsp' },
  { id: 'laugh', label: 'Skratt' },
  { id: 'applause', label: 'Applåd' },
  { id: 'nej', label: 'Nej nej nej' },
  { id: 'cat', label: 'Katt' },
  { id: 'phone', label: 'Telefon' },
  { id: 'ding', label: 'Fel-ding' },
  { id: 'usb-in', label: 'USB in' },
  { id: 'usb-out', label: 'USB ut' },
  { id: 'teams', label: 'Ringning' },
] as const

export type SoundId = (typeof soundboard)[number]['id']

export function soundFile(id: string): string | null {
  if (id === 'nej') return null
  if (!soundboard.some((sound) => sound.id === id)) return null
  return `/sounds/board/${id}.mp3`
}

export function preloadSoundboard() {
  for (const sound of soundboard) {
    const url = soundFile(sound.id)
    if (url) void preloadSample(url)
  }
}

export function playSound(id: string) {
  keepAudioAlive()
  const url = soundFile(id)
  if (url) {
    playSample(url, 1)
    return
  }
  if (id === 'nej') speakNej()
}

function speakNej() {
  const utter = new SpeechSynthesisUtterance('nej, nej, nej')
  utter.lang = 'sv-SE'
  utter.rate = 0.9
  utter.pitch = 1.3
  const voice = speechSynthesis
    .getVoices()
    .find((item) => item.lang.startsWith('sv'))
  if (voice) utter.voice = voice
  speechSynthesis.speak(utter)
}

export function speakSwedish(text: string) {
  const utter = new SpeechSynthesisUtterance(text)
  utter.lang = 'sv-SE'
  const voice = speechSynthesis
    .getVoices()
    .find((item) => item.lang.startsWith('sv'))
  if (voice) utter.voice = voice
  speechSynthesis.speak(utter)
}
