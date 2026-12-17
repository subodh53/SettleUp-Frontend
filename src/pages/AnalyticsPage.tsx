import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '../api/client.ts';
import type { AnalyticsResponse, UserProfile } from '../api/contracts.ts';
import { CURRENCIES } from '../lib/currencies.ts';
import { formatMoney } from '../lib/money.ts';

type GroupBy = 'category' | 'month';

interface Filters {
  groupBy: GroupBy;
  from: string;
  to: string;
}

const inputClass =
  'w-full rounded-xl border border-rule bg-surface px-4 py-3 transition focus:border-settled focus:outline-none focus:ring-2 focus:ring-settled/30';

export function AnalyticsPage() {
  const [groupBy, setGroupBy] = useState<GroupBy>('category');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [applied, setApplied] = useState<Filters>({
    groupBy: 'category',
    from: '',
    to: '',
  });
  const [data, setData] = useState<AnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [currency, setCurrency] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get<UserProfile>('/auth/me')
      .then((profile) => {
        if (!cancelled) setCurrency(profile.defaultCurrency);
      })
      .catch(() => {
        if (!cancelled) setCurrency('EUR');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (currency === null) return;
    let cancelled = false;
    apiClient
      .get<AnalyticsResponse>('/analytics/me', {
        currency,
        groupBy: applied.groupBy,
        ...(applied.from
          ? { from: new Date(applied.from).toISOString() }
          : {}),
        ...(applied.to
          ? { to: new Date(applied.to + 'T23:59:59').toISOString() }
          : {}),
      })
      .then((response) => {
        if (cancelled) return;
        setData(response);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Could not load your spending',
        );
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [applied, currency]);

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    setApplied({ groupBy, from, to });
  }

  const max = data
    ? Math.max(0, ...data.buckets.map((bucket) => bucket.amountCents))
    : 0;

  return (
    <main>
      <section className="py-10">
        <h1 className="text-2xl font-semibold tracking-tight">
          Your spending
        </h1>
        <p className="mt-1 max-w-prose text-muted">
          What you actually consumed, from your share of each expense.
          Settlements do not count.
        </p>

        <form
          onSubmit={apply}
          className="mt-6 flex max-w-2xl flex-wrap items-end gap-3 rounded-3xl bg-surface px-5 py-5 shadow-lg ring-1 ring-ink/10"
        >
          <div>
            <label
              htmlFor="analytics-groupby"
              className="text-sm font-medium text-muted"
            >
              Group by
            </label>
            <select
              id="analytics-groupby"
              className={inputClass}
              value={groupBy}
              onChange={(event) =>
                setGroupBy(event.target.value as GroupBy)
              }
            >
              <option value="category">Category</option>
              <option value="month">Month</option>
            </select>
          </div>
          <div>
            <label
              htmlFor="analytics-currency"
              className="text-sm font-medium text-muted"
            >
              Currency
            </label>
            <select
              id="analytics-currency"
              className={inputClass}
              value={currency ?? 'EUR'}
              onChange={(event) => setCurrency(event.target.value)}
            >
              {CURRENCIES.map((option) => (
                <option key={option.code} value={option.code}>
                  {option.code}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="analytics-from"
              className="text-sm font-medium text-muted"
            >
              From
            </label>
            <input
              id="analytics-from"
              type="date"
              className={inputClass}
              value={from}
              onChange={(event) => setFrom(event.target.value)}
            />
          </div>
          <div>
            <label
              htmlFor="analytics-to"
              className="text-sm font-medium text-muted"
            >
              To
            </label>
            <input
              id="analytics-to"
              type="date"
              className={inputClass}
              value={to}
              onChange={(event) => setTo(event.target.value)}
            />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="shrink-0 rounded-full bg-ink px-5 py-3 font-semibold text-paper transition hover:bg-settled disabled:cursor-wait disabled:opacity-60"
          >
            Apply
          </button>
        </form>

        {error && (
          <p
            role="alert"
            className="mt-5 max-w-lg rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
          >
            {error}
          </p>
        )}

        {loading && !data && (
          <p className="mt-6 text-muted">Loading spending…</p>
        )}

          <div className="mt-6 max-w-2xl rounded-3xl bg-ink p-6 text-paper shadow-xl">
          <p className="text-sm text-paper/60">Total consumed spend</p>
          <p className="mt-2 font-ledger text-5xl leading-none tracking-tight tabular-nums">
            {formatMoney(data?.totalCents ?? 0, currency ?? 'EUR')}
          </p>
        </div>

        {!loading && data && data.buckets.length === 0 && (
          <p className="mt-6 max-w-lg text-muted">
            No spending in this range yet. Shares from expenses you are part of
            will show up here.
          </p>
        )}

        {data && data.buckets.length > 0 && (
          <ul className="mt-6 max-w-2xl divide-y divide-rule rounded-3xl bg-surface px-5 shadow-lg ring-1 ring-ink/10">
            {data.buckets.map((bucket) => (
              <li key={bucket.key} className="py-4">
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate font-medium">
                    {bucket.label}
                  </span>
                  <span className="shrink-0 font-ledger text-lg tabular-nums">
                    {formatMoney(bucket.amountCents, currency ?? 'EUR')}
                  </span>
                </div>
                <div className="mt-2 h-2 rounded-full bg-ink/10">
                  <div
                    className="h-2 rounded-full bg-settled"
                    style={{
                      width: `${max > 0 ? (bucket.amountCents / max) * 100 : 0}%`,
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
