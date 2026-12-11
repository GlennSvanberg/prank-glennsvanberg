import { openPipWindow } from './pip'

export function PipButton() {
  return (
    <button
      type="button"
      data-testid="open-pip"
      className="key-inline"
      onClick={() => {
        void openPipWindow()
      }}
    >
      Öppna flytande fönster
    </button>
  )
}
