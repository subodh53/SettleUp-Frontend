import { useEffect, useState } from 'react';
import { ApiError, apiClient } from '../../api/client.ts';
import type { BalanceView } from '../../api/contracts.ts';

type Status = 'loading' | 'done' | 'error';

function fmt(cents: number): string {
  if (cents === 0) {
    return '0.00';
  }
  const amount = (Math.abs(cents) / 100).toFixed(2);
  return cents > 0 ? `+$${amount}` : `-$${amount}`;
}

function balanceTitle(balance: BalanceView): string {
  const label = balance.name ?? balance.email;
  if (balance.netCents > 0) {
    return `${label} is owed $${(balance.netCents / 100).toFixed(2)}`;
  }
  if (balance.netCents < 0) {
    return `${label} owes $${(Math.abs(balance.netCents) / 100).toFixed(2)}`;
  }
  return `${label} is settled`;
}

export function BalancesTab({ groupId }: { groupId: string }) {
  const [status, setStatus] = useState<Status>('loading');
  const [balances, setBalances] = useState<BalanceView[]>([]);
  const [message, setMessage] = useState('');

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getById<BalanceView[]>('/groups/{id}/balances', groupId)
      .then((loaded) => {
        if (cancelled) return;
        setBalances(loaded);
        setStatus('done');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setMessage(
          error instanceof ApiError ? error.message : 'Could not load balances',
        );
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [groupId]);

  if (status === 'loading') {
    return <p className="text-muted">Loading balances…</p>;
  }

  if (status === 'error') {
    return (
      <p
        role="alert"
        className="max-w-lg rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
      >
        {message}
      </p>
    );
  }

  if (balances.length === 0) {
    return (
      <p className="text-muted">
        No balances yet. Add an expense to see who owes whom.
      </p>
    );
  }

  return (
    <div>
      <ul className="divide-y divide-rule rounded-3xl bg-surface px-5 shadow-lg ring-1 ring-ink/10">
        {balances.map((balance) => (
          <li
            key={balance.userId}
            className="flex items-center justify-between gap-3 py-4"
          >
            <div className="min-w-0">
              <p className="truncate font-semibold">
                {balance.name ?? balance.email}
              </p>
              <p className="truncate text-sm text-muted">{balance.email}</p>
            </div>
            <span
              title={balanceTitle(balance)}
              className={`shrink-0 font-semibold tabular-nums ${
                balance.netCents > 0
                  ? 'text-settled'
                  : balance.netCents < 0
                    ? 'text-debt'
                    : 'text-muted'
              }`}
            >
              {fmt(balance.netCents)}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">
        Balances always add up to zero across the group.
      </p>
    </div>
  );
}
