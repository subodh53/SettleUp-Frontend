import { useEffect, useState } from 'react'
import { apiClient } from './api/client.ts'
import type { UserProfile } from './api/contracts.ts'
import { LoginPage } from './pages/LoginPage.tsx'
import { RegisterPage } from './pages/RegisterPage.tsx'
import { VerifyEmailPage } from './pages/VerifyEmailPage.tsx'

function HomePage() {
  return (
    <main>
      <section className="mt-8 rounded-3xl bg-ink p-8 text-paper shadow-xl sm:p-10">
        <p className="text-sm text-paper/60">Net across your groups</p>
        <p className="animate-reveal mt-2 font-ledger text-6xl leading-none tracking-tight tabular-nums">
          0.00
        </p>
        <p className="mt-4 max-w-prose text-paper/70">
          Record who paid and what each person consumed. See who owes whom, then
          settle one balance at a time.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href="/register"
            className="inline-flex rounded-full bg-settled px-5 py-2.5 font-semibold text-white transition hover:bg-paper hover:text-ink"
          >
            Create an account
          </a>
          <a
            href="/login"
            className="inline-flex rounded-full px-5 py-2.5 font-semibold ring-1 ring-paper/30 transition hover:bg-paper/10"
          >
            Log in
          </a>
        </div>
      </section>

      <section className="py-10">
        <h2 className="text-2xl font-semibold tracking-tight">How SettleUp works</h2>
        <ol className="mt-2 divide-y divide-rule">
          <li className="flex gap-5 py-5">
            <span className="font-ledger text-2xl text-settled">1</span>
            <div>
              <h3 className="font-semibold">Record who paid</h3>
              <p className="mt-1 max-w-prose text-muted">
                Add a shared expense and who covered it. Shares are worked out in
                exact cents, with no rounding surprises.
              </p>
            </div>
          </li>
          <li className="flex gap-5 py-5">
            <span className="font-ledger text-2xl text-settled">2</span>
            <div>
              <h3 className="font-semibold">See who owes whom</h3>
              <p className="mt-1 max-w-prose text-muted">
                Each group shows a single net balance per person. Positive means you
                are owed; negative means you owe.
              </p>
            </div>
          </li>
          <li className="flex gap-5 py-5">
            <span className="font-ledger text-2xl text-settled">3</span>
            <div>
              <h3 className="font-semibold">Settle your balance</h3>
              <p className="mt-1 max-w-prose text-muted">
                Settle only your own balance when you are ready. The expenses behind
                it lock, so the record stays settled.
              </p>
            </div>
          </li>
        </ol>
      </section>
    </main>
  )
}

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
        ) : (
          <HomePage />
        )}
      </div>
    </div>
  )
}
