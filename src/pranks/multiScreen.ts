import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export type DisplayRole = 'pending' | 'primary' | 'secondary'

export type ManagedScreen = {
  availLeft: number
  availTop: number
  availWidth: number
  availHeight: number
  left: number
  top: number
  width: number
  height: number
  label: string
}

type ScreenDetails = {
  screens: ManagedScreen[]
  currentScreen: ManagedScreen
}

export type PrankPacket = {
  type: string
  [key: string]: unknown
}

type DetailsWindow = Window & {
  getScreenDetails?: () => Promise<ScreenDetails>
}

function detailsApi(): DetailsWindow['getScreenDetails'] | undefined {
  return (window as DetailsWindow).getScreenDetails
}

export function secondaryUrl(
  path: string,
  screenIndex: number,
  extra: Record<string, string>,
) {
  const url = new URL(path, window.location.origin)
  url.searchParams.set('display', 'secondary')
  url.searchParams.set('screen', String(screenIndex))
  for (const [key, value] of Object.entries(extra)) {
    url.searchParams.set(key, value)
  }
  return url.toString()
}

function isSameScreen(a: ManagedScreen, b: ManagedScreen) {
  return a.left === b.left && a.top === b.top && a.width === b.width
}

/**
 * Fullscreen on every detected screen, with a BroadcastChannel so the
 * windows stay in sync. See the README.
 */
export function useMultiScreen(channelName: string) {
  const [role, setRole] = useState<DisplayRole>('pending')
  const [screenIndex, setScreenIndex] = useState(0)
  const [params, setParams] = useState<URLSearchParams>(new URLSearchParams())
  const [detected, setDetected] = useState<number | null>(null)
  const [extended, setExtended] = useState(false)
  const [supported, setSupported] = useState(false)
  const popups = useRef<Window[]>([])
  const channelRef = useRef<BroadcastChannel | null>(null)
  const listeners = useRef(new Set<(packet: PrankPacket) => void>())
  const closed = useRef(false)

  const closeAll = useCallback(() => {
    if (closed.current) return
    closed.current = true
    try {
      channelRef.current?.postMessage({ type: 'exit' })
    } catch {
      /* channel already closed */
    }
    for (const popup of popups.current) {
      popup.close()
    }
    popups.current = []
    if (
      new URLSearchParams(window.location.search).get('display') === 'secondary'
    ) {
      window.close()
    }
  }, [])

  useEffect(() => {
    const search = new URLSearchParams(window.location.search)
    const secondary = search.get('display') === 'secondary'
    setParams(search)
    setRole(secondary ? 'secondary' : 'primary')
    setScreenIndex(Number(search.get('screen') || (secondary ? '1' : '0')))
    setSupported(typeof detailsApi() === 'function')
    const screenWithExtended = window.screen as Screen & {
      isExtended?: boolean
    }
    setExtended(screenWithExtended.isExtended === true)
  }, [])

  useEffect(() => {
    if (role !== 'primary' || !supported) return
    void navigator.permissions
      .query({ name: 'window-management' as PermissionName })
      .then(async (status) => {
        if (status.state !== 'granted') return
        const ask = detailsApi()
        if (typeof ask !== 'function') return
        const details = await ask()
        setDetected(details.screens.length)
      })
      .catch(() => undefined)
  }, [role, supported])

  useEffect(() => {
    const channel = new BroadcastChannel(channelName)
    channelRef.current = channel
    channel.onmessage = (event: MessageEvent<PrankPacket>) => {
      const packet = event.data
      if (packet.type === 'exit') {
        closeAll()
        return
      }
      listeners.current.forEach((listener) => listener(packet))
    }
    return () => {
      channel.close()
      if (channelRef.current === channel) channelRef.current = null
    }
  }, [channelName, closeAll])

  const post = useCallback((packet: PrankPacket) => {
    channelRef.current?.postMessage(packet)
  }, [])

  const subscribe = useCallback((listener: (packet: PrankPacket) => void) => {
    listeners.current.add(listener)
    return () => {
      listeners.current.delete(listener)
    }
  }, [])

  const launch = useCallback(
    async (path: string, extra: Record<string, string>) => {
      const ask = detailsApi()
      if (!ask) return { opened: 0, supported: false as const }
      try {
        const details = await ask()
        setDetected(details.screens.length)
        const current = details.currentScreen
        try {
          await document.documentElement.requestFullscreen({
            screen: current,
          } as FullscreenOptions & { screen: ManagedScreen })
        } catch {
          /* plain fullscreen from the click still stands */
        }
        const others = details.screens.filter(
          (screen) => !isSameScreen(screen, current),
        )
        others.forEach((screen, index) => {
          const features = [
            'popup',
            'fullscreen',
            `left=${screen.availLeft}`,
            `top=${screen.availTop}`,
            `width=${screen.availWidth}`,
            `height=${screen.availHeight}`,
          ].join(',')
          const popup = window.open(
            secondaryUrl(path, index + 1, extra),
            '_blank',
            features,
          )
          if (popup) popups.current.push(popup)
        })
        post({ type: 'screens', count: details.screens.length })
        return {
          opened: others.length,
          supported: true as const,
          count: details.screens.length,
        }
      } catch {
        return { opened: 0, supported: true as const, denied: true }
      }
    },
    [post],
  )

  const openFallback = useCallback(
    (path: string, extra: Record<string, string>) => {
      const popup = window.open(
        secondaryUrl(path, Math.max(detected ?? 2, 2) - 1, extra),
        '_blank',
        'popup,width=1280,height=800',
      )
      if (popup) popups.current.push(popup)
    },
    [detected],
  )

  return useMemo(
    () => ({
      role,
      screenIndex,
      params,
      detected,
      extended,
      supported,
      launch,
      openFallback,
      post,
      subscribe,
      closeAll,
    }),
    [
      role,
      screenIndex,
      params,
      detected,
      extended,
      supported,
      launch,
      openFallback,
      post,
      subscribe,
      closeAll,
    ],
  )
}

export function screenSummary(input: {
  supported: boolean
  detected: number | null
  extended: boolean
}) {
  if (input.detected !== null) {
    return input.detected === 1
      ? '1 skärm upptäckt'
      : `${input.detected} skärmar upptäckta`
  }
  if (!input.supported) return '1 skärm upptäckt'
  if (input.extended) return 'Flera skärmar'
  return '1 skärm upptäckt'
}
