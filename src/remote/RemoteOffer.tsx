import type { LinkStatus } from './types'

export function RemoteOffer(props: {
  enabled: boolean
  onEnabled: (value: boolean) => void
  code: string
  url: string
  qr: string
  status: LinkStatus
}) {
  return (
    <div className="rounded-2xl border border-line bg-ink-2/50 p-4">
      <label className="flex items-center gap-3 text-sm">
        <input
          type="checkbox"
          checked={props.enabled}
          data-testid="remote-toggle"
          onChange={(event) => props.onEnabled(event.target.checked)}
        />
        Fjärrkontroll
      </label>
      {props.enabled ? (
        <div className="mt-4 flex flex-wrap items-center gap-4">
          {props.qr ? (
            <img src={props.qr} alt="QR-kod till fjärrkontrollen" className="h-36 w-36 rounded-lg bg-white p-2" />
          ) : null}
          <div>
            <p className="font-mono text-3xl tracking-[0.3em]" data-testid="remote-code">
              {props.code}
            </p>
            <p className="mt-2 max-w-xs break-all text-sm text-muted">{props.url || `/remote/${props.code}`}</p>
            <p className="mt-2 text-xs text-muted">
              {props.status === 'connected' ? 'Telefonen är ansluten' : 'Öppna länken på telefonen innan Start'}
            </p>
          </div>
        </div>
      ) : null}
    </div>
  )
}
