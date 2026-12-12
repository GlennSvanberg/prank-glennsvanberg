let context: AudioContext | null = null

export function getAudioContext(): AudioContext {
  if (!context) {
    const legacy = (
      window as unknown as { webkitAudioContext?: typeof AudioContext }
    ).webkitAudioContext
    const Ctor = legacy ?? window.AudioContext
    context = new Ctor()
  }
  return context
}
