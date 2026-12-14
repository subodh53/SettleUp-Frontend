import { useEffect, useRef, useState } from 'react';
import { ApiError, apiClient } from '../api/client.ts';
import type { UserProfile } from '../api/contracts.ts';

type Status = 'loading' | 'success' | 'error';

const messageClass: Record<Status, string> = {
  loading: 'bg-paper text-muted ring-rule',
  success: 'bg-settled/10 font-medium text-settled ring-settled/20',
  error: 'bg-debt/10 font-medium text-debt ring-debt/20',
};

export function VerifyEmailPage() {
  const token = new URLSearchParams(window.location.search).get('token') ?? '';
  const started = useRef(false);
  const [status, setStatus] = useState<Status>('loading');
  const [message, setMessage] = useState('Verifying your email…');

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    apiClient
      .post<UserProfile>('/auth/verify-email', { token })
      .then((user) => {
        setMessage(`Email verified. Welcome, ${user.name ?? user.email}!`);
        setStatus('success');
      })
      .catch((error: unknown) => {
        setMessage(error instanceof ApiError ? error.message : 'Verification failed');
        setStatus('error');
      });
  }, [token]);

  return (
    <main className="flex justify-center py-10 sm:py-16">
      <div className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-xl ring-1 ring-ink/10 sm:p-8">
        <h1 className="text-2xl font-semibold tracking-tight">Verify your email</h1>
        <p
          role={status === 'error' ? 'alert' : 'status'}
          className={`mt-5 rounded-2xl px-4 py-3 text-sm ring-1 ${messageClass[status]}`}
        >
          {message}
        </p>
        {status === 'success' && (
          <a
            href="/"
            className="mt-6 inline-flex w-full justify-center rounded-full bg-ink px-5 py-3 font-semibold text-paper transition hover:bg-settled"
          >
            Go to your groups
          </a>
        )}
      </div>
    </main>
  );
}
