import { useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '../api/client.ts';
import { PasswordField } from '../components/PasswordField.tsx';
import { CURRENCIES, suggestCurrencyFromTimezone } from '../lib/currencies.ts';

type Status = 'idle' | 'loading' | 'success' | 'error';

const inputClass =
  'w-full rounded-xl border border-rule bg-paper/60 px-4 py-3 transition focus:border-settled focus:bg-white focus:outline-none focus:ring-2 focus:ring-settled/30';

const panelClass =
  'w-full max-w-md rounded-3xl bg-surface p-6 shadow-xl ring-1 ring-ink/10 sm:p-8';

export function RegisterPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [defaultCurrency, setDefaultCurrency] = useState(
    suggestCurrencyFromTimezone(),
  );
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedName = name.trim();
    if (!trimmedName) {
      setMessage('Your name is required');
      setStatus('error');
      return;
    }
    setStatus('loading');
    setMessage('');
    try {
      const response = await apiClient.post<{ message: string }>('/auth/register', {
        email: email.trim(),
        password,
        name: trimmedName,
        defaultCurrency,
      });
      setMessage(response.message);
      setStatus('success');
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Registration failed');
      setStatus('error');
    }
  }

  return (
    <main className="flex justify-center py-10 sm:py-16">
      <div className={panelClass}>
        <h1 className="text-2xl font-semibold tracking-tight">
          Create your SettleUp account
        </h1>
        <p className="mt-1 text-sm text-muted">
          Verify your email, then start splitting costs with your people.
        </p>
        <form onSubmit={submit} className="mt-6 grid gap-4">
          <div className="grid gap-1.5">
            <label htmlFor="register-name" className="text-sm font-semibold">
              Name
            </label>
            <input
              id="register-name"
              required
              className={inputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="register-email" className="text-sm font-semibold">
              Email
            </label>
            <input
              id="register-email"
              type="email"
              required
              className={inputClass}
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>
          <PasswordField
            id="register-password"
            value={password}
            onChange={setPassword}
            minLength={8}
          />
          <div className="grid gap-1.5">
            <label htmlFor="register-currency" className="text-sm font-semibold">
              Default currency
            </label>
            <select
              id="register-currency"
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
            {status === 'loading' ? 'Creating account…' : 'Register'}
          </button>
        </form>
        {status === 'success' && (
          <p
            role="status"
            className="mt-5 rounded-2xl bg-settled/10 px-4 py-3 text-sm font-medium text-settled ring-1 ring-settled/20"
          >
            {message}
          </p>
        )}
        {status === 'error' && (
          <p
            role="alert"
            className="mt-5 rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
          >
            {message}
          </p>
        )}
        <p className="mt-6 text-sm text-muted">
          Already have an account?{' '}
          <a href="/login" className="font-semibold text-settled underline-offset-4 hover:underline">
            Log in
          </a>
        </p>
      </div>
    </main>
  );
}
