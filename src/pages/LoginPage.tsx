import { useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '../api/client.ts';
import type { UserProfile } from '../api/contracts.ts';

type Status = 'idle' | 'loading' | 'error';

const inputClass =
  'w-full rounded-xl border border-rule bg-paper/60 px-4 py-3 transition focus:border-settled focus:bg-white focus:outline-none focus:ring-2 focus:ring-settled/30';

export function LoginPage({
  onLoggedIn,
}: {
  onLoggedIn: (user: UserProfile) => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('loading');
    setMessage('');
    try {
      const user = await apiClient.post<UserProfile>('/auth/login', {
        email,
        password,
      });
      onLoggedIn(user);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Login failed');
      setStatus('error');
    }
  }

  return (
    <main className="flex justify-center py-10 sm:py-16">
      <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-xl ring-1 ring-ink/10 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Log in to SettleUp</h1>
        <p className="mt-1 text-sm text-muted">Welcome back. Your groups are waiting.</p>
        <form onSubmit={submit} className="mt-6 grid gap-4">
          <div className="grid gap-1.5">
            <label htmlFor="login-email" className="text-sm font-semibold">
              Email
            </label>
            <input
              id="login-email"
              type="email"
              required
              className={inputClass}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="login-password" className="text-sm font-semibold">
              Password
            </label>
            <input
              id="login-password"
              type="password"
              required
              className={inputClass}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={status === 'loading'}
            className="mt-2 w-full rounded-full bg-ink px-5 py-3 font-semibold text-paper transition hover:bg-settled active:scale-[0.99] disabled:cursor-wait disabled:opacity-60"
          >
            {status === 'loading' ? 'Logging in…' : 'Log in'}
          </button>
        </form>
        {status === 'error' && (
          <p
            role="alert"
            className="mt-5 rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
          >
            {message}
          </p>
        )}
        <p className="mt-6 text-sm text-muted">
          New to SettleUp?{' '}
          <a href="/register" className="font-semibold text-settled underline-offset-4 hover:underline">
            Create an account
          </a>
        </p>
      </div>
    </main>
  );
}
