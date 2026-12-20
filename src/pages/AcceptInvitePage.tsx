import { useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '../api/client.ts';
import type { UserProfile } from '../api/contracts.ts';
import { PasswordField } from '../components/PasswordField.tsx';
import { CURRENCIES, suggestCurrencyFromTimezone } from '../lib/currencies.ts';

type Status = 'idle' | 'loading' | 'error';

const inputClass =
  'w-full rounded-xl border border-rule bg-paper/60 px-4 py-3 transition focus:border-settled focus:bg-white focus:outline-none focus:ring-2 focus:ring-settled/30';

export function AcceptInvitePage({
  onAccepted,
}: {
  onAccepted: (user: UserProfile) => void;
}) {
  const token = new URLSearchParams(window.location.search).get('token') ?? '';
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [defaultCurrency, setDefaultCurrency] = useState(
    suggestCurrencyFromTimezone(),
  );
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('loading');
    setMessage('');
    const trimmedName = name.trim();
    if (!trimmedName) {
      setMessage('Your name is required');
      setStatus('error');
      return;
    }
    try {
      const user = await apiClient.post<UserProfile>('/auth/accept-invite', {
        token,
        name: trimmedName,
        password,
        defaultCurrency,
      });
      onAccepted(user);
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : 'Could not accept the invite',
      );
      setStatus('error');
    }
  }

  return (
    <main className="flex justify-center py-10 sm:py-16">
      <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-xl ring-1 ring-ink/10 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Accept your invite</h1>
        <p className="mt-1 text-sm text-muted">
          Set your name and a password to join SettleUp.
        </p>
        <form onSubmit={submit} className="mt-6 grid gap-4">
          <div className="grid gap-1.5">
            <label htmlFor="accept-name" className="text-sm font-semibold">
              Your name
            </label>
            <input
              id="accept-name"
              required
              className={inputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <PasswordField
            id="accept-password"
            value={password}
            onChange={setPassword}
            minLength={8}
          />
          <div className="grid gap-1.5">
            <label htmlFor="accept-currency" className="text-sm font-semibold">
              Default currency
            </label>
            <select
              id="accept-currency"
              className={inputClass}
              value={defaultCurrency}
              onChange={(event) => setDefaultCurrency(event.target.value)}
            >
              {CURRENCIES.map((currency) => (
                <option key={currency.code} value={currency.code}>
                  {currency.label}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={status === 'loading'}
            className="mt-2 w-full rounded-full bg-ink px-5 py-3 font-semibold text-paper transition hover:bg-settled active:scale-[0.99] disabled:cursor-wait disabled:opacity-60"
          >
            {status === 'loading' ? 'Joining…' : 'Accept invite'}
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
      </div>
    </main>
  );
}
