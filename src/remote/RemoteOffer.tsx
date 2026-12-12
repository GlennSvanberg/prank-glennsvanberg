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
  const toggle = props.locked ? null : (
    <span className="switch">
      <input
        type="checkbox"
        role="switch"
        checked={props.enabled}
        data-testid="remote-toggle"
        aria-checked={props.enabled}
        onChange={(event) => props.onEnabled?.(event.target.checked)}
      />
      <span className="switch-face" aria-hidden="true" />
    </span>
  )

  return (
    <div className="remote-offer">
      {props.locked ? (
        <div className="offer-row">
          <span>Fjärrkontroll</span>
        </div>
      ) : (
        <label className="offer-row">
          Fjärrkontroll
          {toggle}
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
