import { useEffect, useState } from 'react'
import { apiClient } from './api/client.ts'
import type { UserProfile } from './api/contracts.ts'
import { HomePage } from './components/HomePage.tsx'
import { LandingPage } from './components/LandingPage.tsx'
import { PwaInstallPrompt } from './components/PwaInstallPrompt.tsx'
import { PwaUpdatePrompt } from './components/PwaUpdatePrompt.tsx'
import { AcceptInvitePage } from './pages/AcceptInvitePage.tsx'
import { AnalyticsPage } from './pages/AnalyticsPage.tsx'
import { GroupDetailPage } from './pages/GroupDetailPage.tsx'
import { HistoryPage } from './pages/HistoryPage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { RegisterPage } from './pages/RegisterPage.tsx'
import { ProfilePage } from './pages/ProfilePage.tsx'
import { VerifyEmailPage } from './pages/VerifyEmailPage.tsx'

function navClass(active: boolean, solid = false): string {
  if (active) {
    return solid
      ? 'rounded-full bg-settled px-3 py-1.5 font-semibold text-white transition'
      : 'rounded-full bg-settled/15 px-3 py-1.5 font-semibold text-settled transition'
  }
  return solid
    ? 'rounded-full bg-ink px-4 py-1.5 font-semibold text-paper transition hover:bg-settled'
    : 'rounded-full px-3 py-1.5 text-settled transition hover:bg-settled/10'
}

export default function App() {
  const path = window.location.pathname
  const [user, setUser] = useState<UserProfile | null>(null)
  const [authLoading, setAuthLoading] = useState(true)

  useEffect(() => {
    apiClient
      .get<UserProfile>('/auth/me')
      .then(setUser)
      .catch(() => setUser(null))
      .finally(() => setAuthLoading(false))
  }, [])

  async function logout() {
    try {
      await apiClient.post<void>('/auth/logout')
    } finally {
      setUser(null)
      window.location.assign('/')
    }
  }

  const groupId = path.startsWith('/groups/')
    ? decodeURIComponent(path.slice('/groups/'.length))
    : null

  return (
    <div className="min-h-screen w-full bg-paper text-ink">
      <header className="sticky top-0 z-10 border-b border-ink/10 bg-paper/80 backdrop-blur">
        <div className="mx-auto flex w-full max-w-4xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-8">
          <a href="/" className="font-ledger text-2xl tracking-tight text-ink no-underline">
            SettleUp
          </a>
          <nav aria-label="Main" className="flex flex-wrap items-center gap-2 text-sm">
            <a href="/" aria-current={path === '/' ? 'page' : undefined} className={navClass(path === '/')}>
              Home
            </a>
            {!authLoading && user ? (
              <>
                <a
                  href="/history"
                  aria-current={path === '/history' ? 'page' : undefined}
                  className={navClass(path === '/history')}
                >
                  History
                </a>
                <a
                  href="/analytics"
                  aria-current={path === '/analytics' ? 'page' : undefined}
                  className={navClass(path === '/analytics')}
                >
                  Analytics
                </a>
                <a
                  href="/profile"
                  aria-current={path === '/profile' ? 'page' : undefined}
                  className={navClass(path === '/profile')}
                >
                  {user.name ?? user.email}
                </a>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="rounded-full px-3 py-1.5 font-medium text-settled transition hover:bg-settled/10"
                >
                  Log out
                </button>
              </>
            ) : authLoading ? null : (
              <>
                <a
                  href="/login"
                  aria-current={path === '/login' ? 'page' : undefined}
                  className={navClass(path === '/login')}
                >
                  Log in
                </a>
                <a
                  href="/register"
                  aria-current={path === '/register' ? 'page' : undefined}
                  className={navClass(path === '/register', true)}
                >
                  Register
                </a>
              </>
            )}
          </nav>
        </div>
      </header>

      <div className="mx-auto w-full max-w-4xl px-4 sm:px-8">
        {path === '/register' ? (
          <RegisterPage />
        ) : path === '/verify-email' ? (
          <VerifyEmailPage />
        ) : path === '/login' ? (
          <LoginPage
            onLoggedIn={(profile) => {
              setUser(profile)
              window.location.assign('/')
            }}
          />
        ) : path === '/accept-invite' ? (
          <AcceptInvitePage
            onAccepted={(profile) => {
              setUser(profile)
              window.location.assign('/')
            }}
          />
        ) : path === '/profile' ? (
          authLoading ? (
            <main className="py-10"><p className="text-muted">Loading…</p></main>
          ) : user ? (
            <ProfilePage
              profile={user}
              onUpdated={(updated) => {
                setUser(updated)
              }}
            />
          ) : (
            <main className="py-10"><p className="text-muted">Not logged in.</p></main>
          )
        ) : path === '/history' ? (
          <HistoryPage />
        ) : path === '/analytics' ? (
          <AnalyticsPage />
        ) : groupId ? (
          authLoading ? (
            <main className="py-10"><p className="text-muted">Loading…</p></main>
          ) : (
            <GroupDetailPage groupId={groupId} currentUserId={user?.id ?? ''} />
          )
        ) : authLoading ? (
          <main className="py-10"><p className="text-muted">Loading…</p></main>
        ) : user ? (
          <HomePage user={user} />
        ) : (
          <LandingPage />
        )}
      </div>

      <div
        className="pointer-events-none fixed inset-x-4 bottom-4 z-50 mx-auto flex w-full max-w-md flex-col gap-2"
        style={{ paddingBottom: 'env(safe-area-inset-bottom)' }}
      >
        <PwaUpdatePrompt />
        <PwaInstallPrompt />
      </div>
    </div>
  )
}
