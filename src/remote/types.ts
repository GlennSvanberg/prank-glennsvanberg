export type RemoteMode = 'background' | 'foreground' | 'pip' | 'always'

export type RemoteAction = {
  id: string
  label: string
  input?: 'text' | 'toggle' | 'pad' | 'stick'
  value?: boolean
  mode: RemoteMode
}

export type HelloMessage = {
  type: 'hello'
  prank: string
  name: string
  mode: 'background' | 'foreground'
  pip: boolean
  actions: RemoteAction[]
}

export type PresenceMessage = {
  type: 'presence'
  mode: 'background' | 'foreground'
  pip: boolean
}

export type CommandMessage = {
  type: 'command'
  id: string
  text?: string
  title?: string
  value?: boolean
  x?: number
  y?: number
  click?: boolean
}

export type LinkStatus = 'connecting' | 'connected' | 'disconnected'
