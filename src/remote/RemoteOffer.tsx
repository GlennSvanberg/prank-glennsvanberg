import type { LinkStatus } from './types'

export function RemoteOffer(props: {
  enabled: boolean
  onEnabled?: (value: boolean) => void
  code: string
  qr: string
  status: LinkStatus
  /** Phone-driven pranks always show the code. No opt-in toggle. */
  locked?: boolean
}) {
  return (
    <div className="grid gap-4">
      {props.locked ? null : (
        <label className="flex items-center justify-between gap-3 text-sm font-medium">
          Fjärrkontroll
          <input
            type="checkbox"
            checked={props.enabled}
            data-testid="remote-toggle"
            className="h-5 w-5 accent-amber"
            onChange={(event) => props.onEnabled?.(event.target.checked)}
          />
        </label>
      )}
      {props.enabled ? (
        <div className="flex items-center gap-4">
          {props.qr ? (
            <img
              src={props.qr}
              alt="QR-kod till fjärrkontrollen"
              className="h-32 w-32 rounded-xl bg-white p-1.5"
            />
          ) : null}
          <div>
            <p
              className="font-mono text-3xl tracking-[0.28em]"
              data-testid="remote-code"
            >
              {props.code}
            </p>
            {props.status === 'connected' ? (
              <p className="mt-2 text-sm text-amber">Ansluten</p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
