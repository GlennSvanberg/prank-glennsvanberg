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
    <div className="remote-offer">
      {props.locked ? null : (
        <label className="offer-row">
          Fjärrkontroll
          <input
            type="checkbox"
            checked={props.enabled}
            data-testid="remote-toggle"
            onChange={(event) => props.onEnabled?.(event.target.checked)}
          />
        </label>
      )}
      {props.enabled ? (
        <div className="offer-code">
          {props.qr ? (
            <img
              src={props.qr}
              alt="QR-kod till fjärrkontrollen"
              className="qr"
            />
          ) : null}
          <div>
            <p className="code" data-testid="remote-code">
              {props.code}
            </p>
            {props.status === 'connected' ? (
              <p className="status-live">
                <i className="led" aria-hidden="true" />
                Ansluten
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}
