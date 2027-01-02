import { useRegisterSW } from 'virtual:pwa-register/react'

export function PwaUpdatePrompt() {
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    // A long-lived installed app shouldn't miss deploys until reopened:
    // ask the browser for a fresh service worker once an hour.
    onRegisteredSW(_swUrl, registration) {
      if (!registration) return
      setInterval(
        () => {
          void registration.update()
        },
        60 * 60 * 1000,
      )
    },
  })

  if (!needRefresh) {
    return null
  }

  return (
    <div
      className="pointer-events-auto flex items-center gap-3 rounded-2xl border border-ink/10 bg-ink p-4 text-paper shadow-lg shadow-ink/20"
      role="alertdialog"
      aria-label="Update available"
    >
      <p className="min-w-0 flex-1 text-sm font-medium">
        A new version of SettleUp is ready.
      </p>
      <button
        type="button"
        onClick={() => setNeedRefresh(false)}
        className="shrink-0 rounded-full px-3 py-1.5 text-sm font-medium text-paper/80 transition hover:bg-paper/10"
      >
        Later
      </button>
      <button
        type="button"
        onClick={() => void updateServiceWorker(true)}
        className="shrink-0 rounded-full bg-settled px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-settled/90"
      >
        Reload
      </button>
    </div>
  )
}
