import { useCallback, useEffect, useState } from 'react';
import { ApiError, apiClient } from '../api/client.ts';
import type { GroupDetail } from '../api/contracts.ts';
import { ActivityTab } from './group/ActivityTab.tsx';
import { BalancesTab } from './group/BalancesTab.tsx';
import { ExpensesTab } from './group/ExpensesTab.tsx';
import { MembersTab } from './group/MembersTab.tsx';
import { SettleUpDialog } from './group/SettleUpDialog.tsx';

type Tab = 'expenses' | 'balances' | 'activity' | 'members';
type Status = 'loading' | 'done' | 'error';

const tabs: Array<{ id: Tab; label: string }> = [
  { id: 'expenses', label: 'Expenses' },
  { id: 'balances', label: 'Balances' },
  { id: 'activity', label: 'Activity' },
  { id: 'members', label: 'Members' },
];

export function GroupDetailPage({
  groupId,
  currentUserId,
}: {
  groupId: string;
  currentUserId: string;
}) {
  const [status, setStatus] = useState<Status>('loading');
  const [group, setGroup] = useState<GroupDetail | null>(null);
  const [message, setMessage] = useState('');
  const [tab, setTab] = useState<Tab>('expenses');
  const [settleOpen, setSettleOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const refresh = useCallback(() => {
    setRefreshKey((key) => key + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    apiClient
      .getById<GroupDetail>('/groups/{id}', groupId)
      .then((detail) => {
        if (cancelled) return;
        setGroup(detail);
        setStatus('done');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setMessage(
          error instanceof ApiError ? error.message : 'Could not load this group',
        );
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [groupId, refreshKey]);

  const archived = group?.archivedAt !== null && group !== null;

  return (
    <main className="py-10">
      <a
        href="/"
        className="text-sm font-medium text-settled underline-offset-4 hover:underline"
      >
        All groups
      </a>

      {status === 'loading' && <p className="mt-6 text-muted">Loading group…</p>}

      {status === 'error' && (
        <p
          role="alert"
          className="mt-6 max-w-lg rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
        >
          {message}
        </p>
      )}

      {status === 'done' && group && (
        <>
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-semibold tracking-tight">
                {group.name}
              </h1>
              <span className="rounded-full bg-settled/10 px-2.5 py-1 text-xs font-semibold text-settled">
                {group.type === 'DIRECT' ? 'Direct split' : 'Group'}
              </span>
              {group.archivedAt && (
                <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-muted ring-1 ring-rule">
                  Archived
                </span>
              )}
            </div>
            {!archived && (
              <button
                type="button"
                onClick={() => setSettleOpen(true)}
                className="rounded-full bg-ink px-5 py-2.5 font-semibold text-paper transition hover:bg-settled"
              >
                Settle up
              </button>
            )}
          </div>

          <nav
            aria-label="Group sections"
            className="mt-6 flex gap-1 overflow-x-auto border-b border-rule"
          >
            {tabs.map((item) => (
              <button
                key={item.id}
                type="button"
                aria-pressed={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`shrink-0 rounded-t-xl px-4 py-2.5 text-sm font-semibold transition ${
                  tab === item.id
                    ? 'bg-surface text-ink shadow-[inset_0_-2px_0_0_var(--color-settled)]'
                    : 'text-muted hover:text-ink'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          <div key={refreshKey}>
            {tab === 'expenses' && (
              <ExpensesTab
                groupId={group.id}
                currentUserId={currentUserId}
                members={group.members}
                archived={archived}
                onChanged={refresh}
              />
            )}
            {tab === 'balances' && <BalancesTab groupId={group.id} />}
            {tab === 'activity' && <ActivityTab groupId={group.id} />}
            {tab === 'members' && (
              <MembersTab
                groupId={group.id}
                currentUserId={currentUserId}
                archived={archived}
                onChanged={refresh}
              />
            )}
          </div>

          <SettleUpDialog
            groupId={group.id}
            open={settleOpen}
            onClose={() => setSettleOpen(false)}
            onSettled={refresh}
          />
        </>
      )}
    </main>
  );
}
