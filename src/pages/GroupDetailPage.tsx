import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiClient, type ApiPath } from '../api/client.ts';
import type { GroupDetail } from '../api/contracts.ts';
import { ActivityTab } from './group/ActivityTab.tsx';
import { BalancesTab } from './group/BalancesTab.tsx';
import { ExpensesTab } from './group/ExpensesTab.tsx';
import { MembersTab } from './group/MembersTab.tsx';
import { SettleUpDialog } from './group/SettleUpDialog.tsx';

type Tab = 'expenses' | 'balances' | 'activity' | 'members';
type Status = 'loading' | 'done' | 'error';
type RenameStatus = 'idle' | 'saving' | 'error';

const inputClass =
  'w-full rounded-xl border border-rule bg-surface px-4 py-2.5 transition focus:border-settled focus:outline-none focus:ring-2 focus:ring-settled/30';

// apiClient only substitutes {id} for GET (getById); reuse the same
// replacement for PATCH templates, casting back to ApiPath.
function byId(template: ApiPath, id: string): ApiPath {
  return template.replace('{id}', encodeURIComponent(id)) as ApiPath;
}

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
  const [editingName, setEditingName] = useState(false);
  const [nameDraft, setNameDraft] = useState('');
  const [renameStatus, setRenameStatus] = useState<RenameStatus>('idle');
  const [renameMessage, setRenameMessage] = useState('');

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

  function startEditName() {
    if (!group) return;
    setNameDraft(group.name);
    setRenameMessage('');
    setRenameStatus('idle');
    setEditingName(true);
  }

  function cancelEditName() {
    setEditingName(false);
    setRenameMessage('');
    setRenameStatus('idle');
  }

  async function submitRename(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!group) return;
    const name = nameDraft.trim();
    if (!name) {
      setRenameMessage('Give the group a name.');
      setRenameStatus('error');
      return;
    }
    if (name === group.name) {
      cancelEditName();
      return;
    }
    setRenameStatus('saving');
    setRenameMessage('');
    try {
      const updated = await apiClient.patch<GroupDetail>(byId('/groups/{id}', group.id), {
        name,
      });
      setGroup(updated);
      setEditingName(false);
      setRenameStatus('idle');
    } catch (error) {
      setRenameMessage(
        error instanceof ApiError ? error.message : 'Could not rename this group',
      );
      setRenameStatus('error');
    }
  }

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
              {editingName ? (
                <form onSubmit={submitRename} className="flex flex-wrap items-center gap-2">
                  <label htmlFor="group-name-input" className="sr-only">
                    Group name
                  </label>
                  <input
                    id="group-name-input"
                    className={`${inputClass} w-64 max-w-full text-lg font-semibold`}
                    value={nameDraft}
                    autoFocus
                    onFocus={(event) => event.target.select()}
                    onChange={(event) => setNameDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Escape') cancelEditName();
                    }}
                  />
                  <button
                    type="submit"
                    disabled={renameStatus === 'saving'}
                    className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-settled disabled:cursor-wait disabled:opacity-60"
                  >
                    {renameStatus === 'saving' ? 'Saving…' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={cancelEditName}
                    disabled={renameStatus === 'saving'}
                    className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-ink/20 transition hover:bg-ink/5 disabled:opacity-60"
                  >
                    Cancel
                  </button>
                  {renameStatus === 'error' && renameMessage && (
                    <p role="alert" className="w-full text-sm font-medium text-debt">
                      {renameMessage}
                    </p>
                  )}
                </form>
              ) : (
                <>
                  <h1 className="text-3xl font-semibold tracking-tight">
                    {group.name}
                  </h1>
                  {!archived && (
                    <button
                      type="button"
                      onClick={startEditName}
                      className="rounded-full px-3 py-1.5 text-sm font-semibold text-settled ring-1 ring-settled/40 transition hover:bg-settled/10"
                    >
                      Edit
                    </button>
                  )}
                </>
              )}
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
