import { useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '../api/client.ts';
import type { UserProfile, UpdateProfileRequest } from '../api/contracts.ts';
import { CURRENCIES } from '../lib/currencies.ts';

type Status = 'idle' | 'loading' | 'error';

const inputClass =
  'w-full rounded-xl border border-rule bg-paper/60 px-4 py-3 transition focus:border-settled focus:bg-white focus:outline-none focus:ring-2 focus:ring-settled/30';

const panelClass =
  'w-full max-w-md rounded-3xl bg-surface p-6 shadow-xl ring-1 ring-ink/10 sm:p-8';

interface ProfilePageProps {
  profile: UserProfile;
  onUpdated: (profile: UserProfile) => void;
}

export function ProfilePage({
  profile,
  onUpdated,
}: ProfilePageProps) {
  const [name, setName] = useState(profile.name ?? '');
  const [defaultCurrency, setDefaultCurrency] = useState(
    profile.defaultCurrency,
  );
  const [status, setStatus] = useState<Status>('idle');
  const [message, setMessage] = useState('');

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus('loading');
    setMessage('');

    const patch: UpdateProfileRequest = {};
    const trimmedName = name.trim();
    if (trimmedName !== profile.name) {
      patch.name = trimmedName;
    }
    if (defaultCurrency !== profile.defaultCurrency) {
      patch.defaultCurrency = defaultCurrency;
    }

    try {
      const updated = await apiClient.patch<UserProfile>('/auth/me', patch);
      onUpdated(updated);
      setName(updated.name ?? '');
      setDefaultCurrency(updated.defaultCurrency);
      setStatus('idle');
      setMessage('Profile updated.');
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : 'Could not update profile',
      );
      setStatus('error');
    }
  }

  return (
    <main className="flex justify-center py-10 sm:py-16">
      <div className={panelClass}>
        <h1 className="text-2xl font-semibold tracking-tight">Profile</h1>
        <p className="mt-1 text-sm text-muted">
          Manage your display name and default currency.
        </p>
        <form onSubmit={submit} className="mt-6 grid gap-4">
          <div className="grid gap-1.5">
            <label htmlFor="profile-email" className="text-sm font-semibold">
              Email
            </label>
            <input
              id="profile-email"
              type="email"
              disabled
              className={inputClass}
              value={profile.email}
            />
          </div>
          <div className="grid gap-1.5">
            <label htmlFor="profile-name" className="text-sm font-semibold">
              Name
            </label>
            <input
              id="profile-name"
              className={inputClass}
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <label
              htmlFor="profile-default-currency"
              className="text-sm font-semibold"
            >
              Default currency
            </label>
            <select
              id="profile-default-currency"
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
            {status === 'loading' ? 'Saving…' : 'Save'}
          </button>
          {status === 'error' && message && (
            <p
              role="alert"
              className="mt-5 rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
            >
              {message}
            </p>
          )}
        </form>
        <p className="mt-6 text-sm text-muted">
          Your default currency pre-fills the currency dropdown when creating
          new groups.
        </p>
      </div>
    </main>
  );
}
