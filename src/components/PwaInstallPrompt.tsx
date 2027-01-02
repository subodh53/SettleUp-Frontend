import { useInstallPrompt } from '../lib/useInstallPrompt.ts'

const cardClass =
  'pointer-events-auto flex items-start gap-3 rounded-2xl border border-ink/10 bg-surface p-4 shadow-lg shadow-ink/10'

export function PwaInstallPrompt() {
  const { canPrompt, showIosInstructions, isInstalled, wasDismissed, promptInstall, dismiss } =
    useInstallPrompt()

  if (isInstalled || wasDismissed || (!canPrompt && !showIosInstructions)) {
    return null
  }

  return (
    <div className={cardClass} role="dialog" aria-label="Install SettleUp">
      <img
        src="/icons/icon-192x192.png"
        alt=""
        className="h-10 w-10 shrink-0 rounded-lg"
      />
      <div className="min-w-0 flex-1">
        <p className="font-semibold text-ink">Install SettleUp</p>
        {canPrompt ? (
          <>
            <p className="text-sm text-muted">
              Add SettleUp to your home screen for full-screen, app-like access.
            </p>
            <div className="mt-2 flex gap-2">
              <button
                type="button"
                onClick={() => void promptInstall()}
                className="rounded-full bg-settled px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-settled/90"
              >
                Install
              </button>
              <button
                type="button"
                onClick={dismiss}
                className="rounded-full px-4 py-1.5 text-sm font-medium text-settled transition hover:bg-settled/10"
              >
                Not now
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="text-sm text-muted">
              In Safari, tap <span className="font-medium text-ink">Share</span> then{' '}
              <span className="font-medium text-ink">Add to Home Screen</span> to install
              SettleUp.
            </p>
            <button
              type="button"
              onClick={dismiss}
              className="mt-2 rounded-full px-4 py-1.5 text-sm font-medium text-settled transition hover:bg-settled/10"
            >
              Got it
            </button>
          </>
        )}
      </div>
    </div>
  )
}
