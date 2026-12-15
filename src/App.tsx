import { useEffect, useState } from 'react'
import { apiClient } from './api/client.ts'
import type { UserProfile } from './api/contracts.ts'
import { HomePage } from './components/HomePage.tsx'
import { AcceptInvitePage } from './pages/AcceptInvitePage.tsx'
import { AnalyticsPage } from './pages/AnalyticsPage.tsx'
import { GroupDetailPage } from './pages/GroupDetailPage.tsx'
import { HistoryPage } from './pages/HistoryPage.tsx'
import { LoginPage } from './pages/LoginPage.tsx'
import { PeoplePage } from './pages/PeoplePage.tsx'
import { RegisterPage } from './pages/RegisterPage.tsx'
import { VerifyEmailPage } from './pages/VerifyEmailPage.tsx'

export default function App() {
  const path = window.location.pathname
  const [user, setUser] = useState<UserProfile | null>(null)

  useEffect(() => {
    apiClient
      .get<UserProfile>('/auth/me')
      .then(setUser)
      .catch(() => setUser(null))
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
          <nav className="flex items-center gap-2 text-sm">
            <a
              href="/"
              className="rounded-full px-3 py-1.5 text-settled transition hover:bg-settled/10"
            >
              Home
            </a>
            {user ? (
              <>
                <a
                  href="/people"
                  className="rounded-full px-3 py-1.5 text-settled transition hover:bg-settled/10"
                >
                  People
                </a>
                <a
                  href="/history"
                  className="rounded-full px-3 py-1.5 text-settled transition hover:bg-settled/10"
                >
                  History
                </a>
                <a
                  href="/analytics"
                  className="rounded-full px-3 py-1.5 text-settled transition hover:bg-settled/10"
                >
                  Analytics
                </a>
                <span className="rounded-full bg-settled/10 px-3 py-1.5 font-medium text-settled">
                  {user.name ?? user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void logout()}
                  className="rounded-full px-3 py-1.5 font-medium text-settled transition hover:bg-settled/10"
                >
                  Log out
                </button>
              </>
            ) : (
              <>
                <a
                  href="/login"
                  className="rounded-full px-3 py-1.5 text-settled transition hover:bg-settled/10"
                >
                  Log in
                </a>
                <a
                  href="/register"
                  className="rounded-full bg-ink px-4 py-1.5 font-semibold text-paper transition hover:bg-settled"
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
        ) : path === '/people' ? (
          <PeoplePage />
        ) : path === '/accept-invite' ? (
          <AcceptInvitePage
            onAccepted={(profile) => {
              setUser(profile)
              window.location.assign('/')
            }}
          />
        ) : path === '/history' ? (
          <HistoryPage />
        ) : path === '/analytics' ? (
          <AnalyticsPage />
        ) : groupId ? (
          <GroupDetailPage groupId={groupId} currentUserId={user?.id ?? ''} />
        ) : (
          <HomePage user={user} />
        )}
      </div>
    </div>
  )
}
