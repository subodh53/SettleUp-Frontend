import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '../api/client.ts';
import type {
  BalanceView,
  GroupSummary,
  UserProfile,
  UserSearchResult,
} from '../api/contracts.ts';

function formatNet(cents: number): string {
  const amount = `$${(Math.abs(cents) / 100).toFixed(2)}`;
  if (cents > 0) return `+${amount} owed to you`;
  if (cents < 0) return `-${amount} you owe`;
  return 'Settled up';
}

type GroupsStatus = 'idle' | 'loading' | 'done' | 'error';
type CreateStatus = 'idle' | 'loading' | 'error';

const inputClass =
  'w-full rounded-xl border border-rule bg-surface px-4 py-3 transition focus:border-settled focus:outline-none focus:ring-2 focus:ring-settled/30';

export function HomePage({ user }: { user: UserProfile | null }) {
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [netsByGroup, setNetsByGroup] = useState<Record<string, number>>({});
  const [groupsStatus, setGroupsStatus] = useState<GroupsStatus>('idle');
  const [groupsMessage, setGroupsMessage] = useState('');

  const [groupName, setGroupName] = useState('');
  const [otherEmail, setOtherEmail] = useState('');
  const [createStatus, setCreateStatus] = useState<CreateStatus>('idle');
  const [createMessage, setCreateMessage] = useState('');

  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) {
      return;
    }
    let cancelled = false;
    apiClient
      .get<GroupSummary[]>('/groups')
      .then(async (loaded) => {
        if (cancelled) return;
        setGroups(loaded);
        setGroupsStatus('done');
        const entries = await Promise.all(
          loaded.map(async (group) => {
            try {
              const balances = await apiClient.getById<BalanceView[]>(
                '/groups/{id}/balances',
                group.id,
              );
              const mine = balances.find((b) => b.userId === userId);
              return [group.id, mine?.netCents] as const;
            } catch {
              return [group.id, undefined] as const;
            }
          }),
        );
        if (cancelled) return;
        setNetsByGroup(
          Object.fromEntries(
            entries.filter((e): e is [string, number] => e[1] !== undefined),
          ),
        );
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setGroupsMessage(
          error instanceof ApiError ? error.message : 'Could not load your groups',
        );
        setGroupsStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreateStatus('loading');
    setCreateMessage('');
    try {
      const trimmedEmail = otherEmail.trim();
      if (trimmedEmail) {
        const matches = await apiClient.get<UserSearchResult[]>('/users/search', {
          q: trimmedEmail,
        });
        const match = matches[0];
        if (!match) {
          setCreateMessage(
            'We could not find anyone with that email. Invite them from People first.',
          );
          setCreateStatus('error');
          return;
        }
        await apiClient.post<GroupSummary>('/groups', { otherUserId: match.id });
      } else if (groupName.trim()) {
        await apiClient.post<GroupSummary>('/groups', { name: groupName.trim() });
      } else {
        setCreateMessage('Give the group a name, or enter the other person’s email.');
        setCreateStatus('error');
        return;
      }

      setGroupName('');
      setOtherEmail('');
      setCreateStatus('idle');
      const refreshed = await apiClient.get<GroupSummary[]>('/groups');
      setGroups(refreshed);
      setGroupsStatus('done');
    } catch (error) {
      setCreateMessage(
        error instanceof ApiError ? error.message : 'Could not create the group',
      );
      setCreateStatus('error');
    }
  }

  return (
    <main>
      <section className="mt-8 rounded-3xl bg-ink p-8 text-paper shadow-xl sm:p-10">
        <p className="text-sm text-paper/60">Net across your groups</p>
        <p className="animate-reveal mt-2 font-ledger text-6xl leading-none tracking-tight tabular-nums">
          0.00
        </p>
        <p className="mt-4 max-w-prose text-paper/70">
          Record who paid and what each person consumed. See who owes whom, then
          settle one balance at a time.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {user ? (
            <a
              href="#groups"
              className="inline-flex rounded-full bg-settled px-5 py-2.5 font-semibold text-white transition hover:bg-paper hover:text-ink"
            >
              View your groups
            </a>
          ) : (
            <>
              <a
                href="/register"
                className="inline-flex rounded-full bg-settled px-5 py-2.5 font-semibold text-white transition hover:bg-paper hover:text-ink"
              >
                Create an account
              </a>
              <a
                href="/login"
                className="inline-flex rounded-full px-5 py-2.5 font-semibold ring-1 ring-paper/30 transition hover:bg-paper/10"
              >
                Log in
              </a>
            </>
          )}
        </div>
      </section>

      {user && (
        <section id="groups" className="scroll-mt-24 py-10">
          <h2 className="text-2xl font-semibold tracking-tight">Your groups</h2>

          {(groupsStatus === 'loading' || groupsStatus === 'idle') && (
            <p className="mt-4 text-muted">Loading your groups…</p>
          )}
          {groupsStatus === 'error' && (
            <p
              role="alert"
              className="mt-4 max-w-lg rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
            >
              {groupsMessage}
            </p>
          )}
          {groupsStatus === 'done' && groups.length === 0 && (
            <p className="mt-4 max-w-prose text-muted">
              No groups yet. Name a group for a trip or project, or enter a friend’s
              email to start a one-to-one split.
            </p>
          )}

          {groups.length > 0 && (
            <ul className="mt-5 divide-y divide-rule rounded-3xl bg-surface px-5 shadow-lg ring-1 ring-ink/10">
              {groups.map((group) => (
                <li key={group.id}>
                  <a
                    href={`/groups/${group.id}`}
                    className="flex items-center justify-between gap-3 py-4"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">{group.name}</span>
                      <span className="block text-sm text-muted">
                        {group.memberCount}{' '}
                        {group.memberCount === 1 ? 'member' : 'members'}
                        {group.archivedAt ? ' · Archived' : ''}
                      </span>
                      {netsByGroup[group.id] !== undefined && (
                        <span
                          className={`block text-sm font-medium ${
                            netsByGroup[group.id] > 0
                              ? 'text-settled'
                              : netsByGroup[group.id] < 0
                                ? 'text-debt'
                                : 'text-muted'
                          }`}
                        >
                          {formatNet(netsByGroup[group.id])}
                        </span>
                      )}
                    </span>
                    <span className="shrink-0 rounded-full bg-settled/10 px-2.5 py-1 text-xs font-semibold text-settled">
                      {group.type === 'DIRECT' ? 'Direct split' : 'Group'}
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          )}

          <h3 className="mt-10 text-lg font-semibold tracking-tight">
            Create a group
          </h3>
          <form onSubmit={createGroup} className="mt-4 grid max-w-lg gap-4">
            <div className="grid gap-1.5">
              <label htmlFor="create-group-name" className="text-sm font-semibold">
                Group name
              </label>
              <input
                id="create-group-name"
                placeholder="Trip to Oslo"
                className={inputClass}
                value={groupName}
                onChange={(event) => setGroupName(event.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <label htmlFor="create-other-email" className="text-sm font-semibold">
                Split with (their email, optional)
              </label>
              <input
                id="create-other-email"
                type="email"
                placeholder="friend@example.com"
                className={inputClass}
                value={otherEmail}
                onChange={(event) => setOtherEmail(event.target.value)}
              />
              <p className="text-sm text-muted">
                With an email, this becomes a private one-to-one split named for the
                two of you.
              </p>
            </div>
            <button
              type="submit"
              disabled={createStatus === 'loading'}
              className="justify-self-start rounded-full bg-ink px-5 py-2.5 font-semibold text-paper transition hover:bg-settled disabled:cursor-wait disabled:opacity-60"
            >
              {createStatus === 'loading' ? 'Creating…' : 'Create group'}
            </button>
          </form>
          {createStatus === 'error' && (
            <p
              role="alert"
              className="mt-4 max-w-lg rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
            >
              {createMessage}
            </p>
          )}
        </section>
      )}

      <section className="border-t border-rule py-10">
        <h2 className="text-2xl font-semibold tracking-tight">How SettleUp works</h2>
        <ol className="mt-2 divide-y divide-rule">
          <li className="flex gap-5 py-5">
            <span className="font-ledger text-2xl text-settled">1</span>
            <div>
              <h3 className="font-semibold">Record who paid</h3>
              <p className="mt-1 max-w-prose text-muted">
                Add a shared expense and who covered it. Shares are worked out in
                exact cents, with no rounding surprises.
              </p>
            </div>
          </li>
          <li className="flex gap-5 py-5">
            <span className="font-ledger text-2xl text-settled">2</span>
            <div>
              <h3 className="font-semibold">See who owes whom</h3>
              <p className="mt-1 max-w-prose text-muted">
                Each group shows a single net balance per person. Positive means you
                are owed; negative means you owe.
              </p>
            </div>
          </li>
          <li className="flex gap-5 py-5">
            <span className="font-ledger text-2xl text-settled">3</span>
            <div>
              <h3 className="font-semibold">Settle your balance</h3>
              <p className="mt-1 max-w-prose text-muted">
                Settle only your own balance when you are ready. The expenses behind
                it lock, so the record stays settled.
              </p>
            </div>
          </li>
        </ol>
      </section>
    </main>
  );
}
