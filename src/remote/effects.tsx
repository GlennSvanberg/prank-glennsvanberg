import { useEffect } from 'react'

import { subscribeCommands } from './bus'
import { nudgePip, resizePip, setPipSkin } from './pip'
import { getPresence, setPresence } from './presence'
import {
  keepAudioAlive,
  playSound,
  preloadSoundboard,
  speakSwedish,
} from './sounds'

/** Background audio and the always-on-top window. */
export function RemoteEffects({ live }: { live: boolean }) {
  useEffect(() => {
    const sync = () => {
      setPresence({
        mode: document.hidden ? 'background' : 'foreground',
        pip: getPresence().pip,
      })
    }
    document.addEventListener('visibilitychange', sync)
    sync()
    return () => document.removeEventListener('visibilitychange', sync)
  }, [])

  useEffect(() => {
    if (!live) return
    keepAudioAlive()
    preloadSoundboard()
  }, [live])

  useEffect(() => {
    return subscribeCommands((command) => {
      if (command.id === 'reset') {
        setPipSkin('idle')
        return
      }
      if (command.id.startsWith('sound:')) {
        playSound(command.id.slice(6))
        return
      }
      if (command.id === 'say' && command.text) {
        speakSwedish(command.text)
        return
      }
      if (command.id.startsWith('pip:')) {
        const skin = command.id.slice(4)
        if (skin === 'grow') resizePip(true)
        else if (skin === 'shrink') resizePip(false)
        else if (skin === 'left') nudgePip(-40, 0)
        else if (skin === 'right') nudgePip(40, 0)
        else if (skin === 'up') nudgePip(0, -40)
        else if (skin === 'down') nudgePip(0, 40)
        else setPipSkin(skin, command.text)
      }
    })
  }, [])

  return null
}
