import { useEffect, useState } from 'react'

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

const DISMISSED_KEY = 'settleup-install-dismissed-at'
// Re-show the hint after 30 days — a dismissal is a "not now", not a "never".
const DISMISS_MS = 30 * 24 * 60 * 60 * 1000

// Captured at module load (not in an effect) so the event isn't lost if
// Chrome fires it before React mounts.
let deferredPrompt: BeforeInstallPromptEvent | null = null
let installed = typeof window !== 'undefined' && isStandalone()
const listeners = new Set<() => void>()

function notify(): void {
  listeners.forEach((listener) => listener())
}

function isStandalone(): boolean {
  if (typeof window === 'undefined') return false
  const nav = navigator as Navigator & { standalone?: boolean }
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    nav.standalone === true
  )
}

function isIos(): boolean {
  if (typeof navigator === 'undefined') return false
  // iPadOS 13+ reports a Mac user agent; touch support gives it away.
  return (
    /iphone|ipad|ipod/i.test(navigator.userAgent) ||
    (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  )
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault()
    deferredPrompt = event as BeforeInstallPromptEvent
    notify()
  })
  window.addEventListener('appinstalled', () => {
    deferredPrompt = null
    installed = true
    notify()
  })
}

function wasDismissedRecently(): boolean {
  try {
    const at = Number(window.localStorage.getItem(DISMISSED_KEY))
    return Number.isFinite(at) && at > 0 && Date.now() - at < DISMISS_MS
  } catch {
    return false
  }
}

export function useInstallPrompt() {
  const [, setVersion] = useState(0)

  useEffect(() => {
    const listener = () => setVersion((v) => v + 1)
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  }, [])

  const dismiss = () => {
    try {
      window.localStorage.setItem(DISMISSED_KEY, String(Date.now()))
    } catch {
      // Storage unavailable (private mode): dismissal just lasts this session.
    }
    setVersion((v) => v + 1)
  }

  const promptInstall = async (): Promise<'accepted' | 'dismissed' | null> => {
    if (!deferredPrompt) return null
    const event = deferredPrompt
    deferredPrompt = null
    await event.prompt()
    const { outcome } = await event.userChoice
    if (outcome === 'accepted') {
      installed = true
    }
    notify()
    return outcome
  }

  return {
    // Android/Chromium: we drive the real install dialog when tapped.
    canPrompt: deferredPrompt !== null,
    // iOS Safari has no install-prompt API; instructions are all we can do.
    showIosInstructions: isIos() && deferredPrompt === null,
    isInstalled: installed,
    isStandalone: isStandalone(),
    wasDismissed: wasDismissedRecently(),
    promptInstall,
    dismiss,
  }
}
