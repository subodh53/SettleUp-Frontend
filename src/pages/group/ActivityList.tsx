import { useEffect, useState } from 'react';
import { ApiError } from '../../api/client.ts';
import { formatMoney } from '../../lib/money.ts';
import type { ActivityFeed, ActivityItem } from '../../api/contracts.ts';

const VERBS: Record<string, string> = {
  EXPENSE_CREATED: 'added an expense',
  EXPENSE_UPDATED: 'updated an expense',
  EXPENSE_DELETED: 'deleted an expense',
  GROUP_CREATED: 'created this group',
  GROUP_RENAMED: 'renamed this group',
  GROUP_PROMOTED: 'turned this into a group',
  MEMBER_ADDED: 'added a member',
  MEMBER_REMOVED: 'removed a member',
  GROUP_ARCHIVED: 'archived this group',
  SETTLEMENT: 'settled a balance',
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function descriptionFromMetadata(metadata: unknown): string | null {
  if (!isRecord(metadata)) return null;
  if (typeof metadata.description === 'string') return metadata.description;
  for (const key of ['after', 'before'] as const) {
    const nested = metadata[key];
    if (isRecord(nested) && typeof nested.description === 'string') {
      return nested.description;
    }
  }
  return null;
}

function verbFor(action: string): string {
  return VERBS[action] ?? action.toLowerCase().replaceAll('_', ' ');
}

function amountFromMetadata(metadata: unknown): number | null {
  if (!isRecord(metadata)) return null;
  const snapshot = metadata.snapshot;
  if (isRecord(snapshot) && typeof snapshot.amountCents === 'number') {
    return snapshot.amountCents;
  }
  return null;
}

export function ActivityList({
  fetchPage,
  groupCurrency,
}: {
  fetchPage: (page: number) => Promise<ActivityFeed>;
  groupCurrency?: string;
}) {
  const [items, setItems] = useState<ActivityItem[]>([]);
  const [page, setPage] = useState(0);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    fetchPage(1)
      .then((feed) => {
        if (cancelled) return;
        setItems(feed.items);
        setPage(feed.page);
        setTotal(feed.total);
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError ? err.message : 'Could not load activity',
        );
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchPage]);

  async function loadMore() {
    if (loading) return;
    setLoading(true);
    setError('');
    try {
      const feed = await fetchPage(page + 1);
      setItems((prev) => [...prev, ...feed.items]);
      setPage(feed.page);
      setTotal(feed.total);
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not load activity',
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      {error && (
        <p
          role="alert"
          className="rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
        >
          {error}
        </p>
      )}

      {loading && items.length === 0 && (
        <p className="text-muted">Loading activity…</p>
      )}

      {!loading && !error && items.length === 0 && (
        <p className="text-muted">
          Nothing here yet. Activity will appear as expenses and membership
          change.
        </p>
      )}

      {items.length > 0 && (
        <ul className="divide-y divide-rule rounded-3xl bg-surface px-5 shadow-lg ring-1 ring-ink/10">
          {items.map((item) => {
            const description = descriptionFromMetadata(item.metadata);
            const amount = amountFromMetadata(item.metadata);
            return (
              <li key={item.id} className="py-4">
                <p>
                  <strong>{item.actorName ?? item.actorEmail}</strong>{' '}
                  {verbFor(item.action)}
                  {description ? ` "${description}"` : ''}
                  {amount !== null && groupCurrency
                    ? ` for ${formatMoney(amount, groupCurrency)}`
                    : ''}
                </p>
                <p className="mt-1 text-sm text-muted">
                  {new Date(item.createdAt).toLocaleString()}
                </p>
              </li>
            );
          })}
        </ul>
      )}

      {items.length < total && (
        <button
          type="button"
          onClick={loadMore}
          disabled={loading}
          className="mt-5 rounded-full bg-ink px-5 py-3 font-semibold text-paper transition hover:bg-settled disabled:cursor-wait disabled:opacity-60"
        >
          {loading ? 'Loading…' : 'Load more'}
        </button>
      )}
    </div>
  );
}
