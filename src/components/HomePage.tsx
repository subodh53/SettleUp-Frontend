import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiClient, type ApiPath } from '../api/client.ts';
import type {
  BalanceView,
  Category,
  ExpenseView,
  GroupSummary,
  InvitationCreated,
  UserProfile,
  UserSearchResult,
} from '../api/contracts.ts';

function formatNet(cents: number): string {
  const amount = `$${(Math.abs(cents) / 100).toFixed(2)}`;
  if (cents > 0) return `+${amount} owed to you`;
  if (cents < 0) return `-${amount} you owe`;
  return 'Settled up';
}

function byId(template: ApiPath, id: string): ApiPath {
  return template.replace('{id}', encodeURIComponent(id)) as ApiPath;
}

type GroupsStatus = 'idle' | 'loading' | 'done' | 'error';
type Action = 'create' | 'split' | null;
type FormStatus = 'idle' | 'loading' | 'error';

const inputClass =
  'w-full rounded-xl border border-rule bg-surface px-4 py-3 transition focus:border-settled focus:outline-none focus:ring-2 focus:ring-settled/30';

export function HomePage({ user }: { user: UserProfile }) {
  const [groups, setGroups] = useState<GroupSummary[]>([]);
  const [netsByGroup, setNetsByGroup] = useState<Record<string, number>>({});
  const [balancesLoaded, setBalancesLoaded] = useState(false);
  const [groupsStatus, setGroupsStatus] = useState<GroupsStatus>('loading');
  const [groupsMessage, setGroupsMessage] = useState('');

  const [activeAction, setActiveAction] = useState<Action>(null);

  // Create group
  const [groupName, setGroupName] = useState('');
  const [createStatus, setCreateStatus] = useState<FormStatus>('idle');
  const [createMessage, setCreateMessage] = useState('');

  // Quick split
  const [splitDescription, setSplitDescription] = useState('');
  const [splitAmount, setSplitAmount] = useState('');
  const [personQuery, setPersonQuery] = useState('');
  const [personResults, setPersonResults] = useState<UserSearchResult[]>([]);
  const [searched, setSearched] = useState(false);
  const [selectedPerson, setSelectedPerson] = useState<UserSearchResult | null>(null);
  const [splitStatus, setSplitStatus] = useState<FormStatus>('idle');
  const [splitMessage, setSplitMessage] = useState('');

  const userId = user.id;
  const totalNetCents = Object.values(netsByGroup).reduce((sum, v) => sum + v, 0);

  useEffect(() => {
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
        setBalancesLoaded(true);
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setGroupsMessage(
          error instanceof ApiError ? error.message : 'Could not load your groups',
        );
        setGroupsStatus('error');
        setBalancesLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [userId]);

  async function createGroup(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = groupName.trim();
    if (!name) {
      setCreateMessage('Give the group a name.');
      setCreateStatus('error');
      return;
    }
    setCreateStatus('loading');
    setCreateMessage('');
    try {
      const group = await apiClient.post<GroupSummary>('/groups', { name });
      window.location.assign(`/groups/${group.id}`);
    } catch (error) {
      setCreateMessage(
        error instanceof ApiError ? error.message : 'Could not create the group',
      );
      setCreateStatus('error');
    }
  }

  async function searchPerson(event?: FormEvent) {
    event?.preventDefault();
    const q = personQuery.trim();
    if (!q) {
      setSplitMessage('Search for a person by name or email, or enter their email.');
      setSplitStatus('error');
      return;
    }
    setSplitStatus('loading');
    setSplitMessage('');
    try {
      const results = await apiClient.get<UserSearchResult[]>('/users/search', { q });
      const filtered = results.filter((r) => r.id !== userId);
      setPersonResults(filtered);
      setSearched(true);
      setSplitStatus('idle');
      if (filtered.length === 1) setSelectedPerson(filtered[0]);
    } catch (error) {
      setSplitMessage(error instanceof ApiError ? error.message : 'Could not search for that person');
      setSplitStatus('error');
    }
  }

  async function invitePerson() {
    const email = personQuery.trim();
    setSplitStatus('loading');
    setSplitMessage('');
    try {
      const created = await apiClient.post<InvitationCreated>('/invitations', { email });
      setSelectedPerson({ id: created.id, email: created.email, name: null, status: 'INVITED' });
      setSplitStatus('idle');
      setSplitMessage(`Invited ${created.email}. They can be part of this split now.`);
    } catch (error) {
      setSplitMessage(error instanceof ApiError ? error.message : 'Could not invite that email');
      setSplitStatus('error');
    }
  }

  async function resolvePerson(): Promise<UserSearchResult | null> {
    if (selectedPerson) return selectedPerson;
    const q = personQuery.trim();
    if (!q) return null;
    const results = await apiClient.get<UserSearchResult[]>('/users/search', { q });
    const match = results.find((r) => r.id !== userId);
    if (match) return match;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(q)) return null;
    const created = await apiClient.post<InvitationCreated>('/invitations', { email: q });
    return { id: created.id, email: created.email, name: null, status: 'INVITED' };
  }

  async function splitExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const description = splitDescription.trim();
    const amountText = splitAmount.trim();
    const dollars = Number(amountText);
    const amountCents = amountText ? Math.round(dollars * 100) : NaN;
    if (!description) {
      setSplitMessage('Add a description for this expense.');
      setSplitStatus('error');
      return;
    }
    if (!amountText || !Number.isFinite(dollars) || amountCents <= 0) {
      setSplitMessage('Enter an amount greater than zero.');
      setSplitStatus('error');
      return;
    }
    if (!selectedPerson && !personQuery.trim()) {
      setSplitMessage('Tell us who you are splitting with.');
      setSplitStatus('error');
      return;
    }
    setSplitStatus('loading');
    setSplitMessage('');
    try {
      const person = await resolvePerson();
      if (!person) {
        setSplitMessage('We could not find that person. Try a full email to invite them.');
        setSplitStatus('error');
        return;
      }
      if (person.id === userId) {
        setSplitMessage('You cannot split an expense with yourself.');
        setSplitStatus('error');
        return;
      }
      const group = await apiClient.post<GroupSummary>('/groups', { otherUserId: person.id });
      const categories = await apiClient.get<Category[]>('/categories');
      const categoryId = categories.find((c) => c.key === 'other')?.id ?? categories[0]?.id;
      if (!categoryId) {
        setSplitMessage('No expense category is available yet. Try again later.');
        setSplitStatus('error');
        return;
      }
      await apiClient.post<ExpenseView>(byId('/groups/{id}/expenses', group.id), {
        description,
        amountCents,
        categoryId,
        paidByUserId: userId,
        splitType: 'EQUAL',
        spentAt: new Date().toISOString(),
        participants: [{ userId }, { userId: person.id }],
      });
      window.location.assign(`/groups/${group.id}`);
    } catch (error) {
      setSplitMessage(error instanceof ApiError ? error.message : 'Could not split this expense');
      setSplitStatus('error');
    }
  }

  const personLooksLikeEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(personQuery.trim());

  return (
    <main>
      <section className="mt-8 rounded-3xl bg-ink p-8 text-paper shadow-xl sm:p-10">
        <p className="text-sm text-paper/60">Net across your groups</p>
        {balancesLoaded ? (
          <>
            <p className="animate-reveal mt-2 font-ledger text-5xl leading-none tracking-tight tabular-nums sm:text-6xl">
              {formatNet(totalNetCents)}
            </p>
            {Object.keys(netsByGroup).length === 0 && groups.length > 0 && (
              <p className="mt-2 text-sm text-paper/60">Based on groups whose balances loaded.</p>
            )}
          </>
        ) : (
          <p aria-live="polite" className="mt-2 font-ledger text-5xl leading-none tracking-tight text-paper/60 tabular-nums sm:text-6xl">
            Loading…
          </p>
        )}
        <p className="mt-4 max-w-prose text-paper/70">
          Record who paid and what each person consumed. See who owes whom, then
          settle one balance at a time.
        </p>
      </section>

      <section id="groups" className="scroll-mt-24 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-2xl font-semibold tracking-tight">Your groups</h2>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              aria-pressed={activeAction === 'create'}
              onClick={() => setActiveAction(activeAction === 'create' ? null : 'create')}
              className={
                activeAction === 'create'
                  ? 'rounded-full bg-ink px-4 py-2 text-sm font-semibold text-paper transition hover:bg-settled'
                  : 'rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-ink/20 transition hover:bg-ink/5'
              }
            >
              Create a group
            </button>
            <button
              type="button"
              aria-pressed={activeAction === 'split'}
              onClick={() => setActiveAction(activeAction === 'split' ? null : 'split')}
              className={
                activeAction === 'split'
                  ? 'rounded-full bg-settled px-4 py-2 text-sm font-semibold text-white transition hover:bg-ink'
                  : 'rounded-full px-4 py-2 text-sm font-semibold text-settled ring-1 ring-settled/40 transition hover:bg-settled/10'
              }
            >
              Split an expense with someone
            </button>
          </div>
        </div>

        {activeAction === 'create' && (
          <form onSubmit={createGroup} className="mt-5 grid max-w-lg gap-4 rounded-3xl bg-surface p-5 shadow-lg ring-1 ring-ink/10">
            <div className="grid gap-1.5">
              <label htmlFor="create-group-name" className="text-sm font-semibold">Group name</label>
              <input id="create-group-name" required placeholder="Trip to Oslo" className={inputClass} value={groupName} onChange={(e) => setGroupName(e.target.value)} />
            </div>
            <button type="submit" disabled={createStatus === 'loading'} className="justify-self-start rounded-full bg-ink px-5 py-2.5 font-semibold text-paper transition hover:bg-settled disabled:cursor-wait disabled:opacity-60">
              {createStatus === 'loading' ? 'Creating…' : 'Create group'}
            </button>
            {createStatus === 'error' && createMessage && (
              <p role="alert" className="rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20">{createMessage}</p>
            )}
          </form>
        )}

        {activeAction === 'split' && (
          <form onSubmit={splitExpense} className="mt-5 grid max-w-lg gap-4 rounded-3xl bg-surface p-5 shadow-lg ring-1 ring-ink/10">
            <div className="grid gap-1.5">
              <label htmlFor="split-description" className="text-sm font-semibold">Description</label>
              <input id="split-description" required placeholder="Dinner" className={inputClass} value={splitDescription} onChange={(e) => setSplitDescription(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <label htmlFor="split-amount" className="text-sm font-semibold">Amount</label>
              <input id="split-amount" required type="number" min="0.01" step="0.01" inputMode="decimal" placeholder="24.00" className={inputClass} value={splitAmount} onChange={(e) => setSplitAmount(e.target.value)} />
            </div>
            <div className="grid gap-1.5">
              <label htmlFor="split-person" className="text-sm font-semibold">Split with</label>
              <div className="flex gap-2">
                <input id="split-person" placeholder="Name or email" className={inputClass} value={personQuery} onChange={(e) => { setPersonQuery(e.target.value); setSelectedPerson(null); setSearched(false); setPersonResults([]); }} />
                <button type="button" onClick={() => void searchPerson()} disabled={splitStatus === 'loading'} className="shrink-0 rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-ink/20 transition hover:bg-ink/5 disabled:opacity-60">
                  Search
                </button>
              </div>
              {selectedPerson && (
                <p className="text-sm font-medium text-settled">
                  Splitting with {selectedPerson.name ?? selectedPerson.email} ({selectedPerson.email})
                </p>
              )}
              {searched && personResults.length > 0 && (
                <ul className="divide-y divide-rule rounded-2xl ring-1 ring-rule">
                  {personResults.map((person) => (
                    <li key={person.id}>
                      <button type="button" onClick={() => setSelectedPerson(person)} aria-pressed={selectedPerson?.id === person.id} className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition hover:bg-paper">
                        <span><span className="block font-semibold">{person.name ?? person.email}</span><span className="block text-sm text-muted">{person.email}</span></span>
                        <span className="text-xs font-semibold text-settled">{person.status === 'ACTIVE' ? 'Active' : 'Invited'}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {searched && personResults.length === 0 && personLooksLikeEmail && (
                <button type="button" onClick={() => void invitePerson()} disabled={splitStatus === 'loading'} className="justify-self-start rounded-full px-4 py-2 text-sm font-semibold text-settled ring-1 ring-settled/40 transition hover:bg-settled/10 disabled:opacity-60">
                  Invite {personQuery.trim()} and split with them
                </button>
              )}
              {searched && personResults.length === 0 && !personLooksLikeEmail && (
                <p className="text-sm text-muted">No one matches that search. Try their full email address to invite them.</p>
              )}
            </div>
            <button type="submit" disabled={splitStatus === 'loading'} className="justify-self-start rounded-full bg-settled px-5 py-2.5 font-semibold text-white transition hover:bg-ink disabled:cursor-wait disabled:opacity-60">
              {splitStatus === 'loading' ? 'Splitting…' : 'Split expense'}
            </button>
            {splitMessage && splitStatus === 'error' && (
              <p role="alert" className="rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20">{splitMessage}</p>
            )}
            {splitMessage && splitStatus !== 'error' && (
              <p role="status" className="rounded-2xl bg-settled/10 px-4 py-3 text-sm font-medium text-settled ring-1 ring-settled/20">{splitMessage}</p>
            )}
          </form>
        )}

        {(groupsStatus === 'loading' || groupsStatus === 'idle') && (
          <p className="mt-4 text-muted">Loading your groups…</p>
        )}
        {groupsStatus === 'error' && (
          <p role="alert" className="mt-4 max-w-lg rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20">{groupsMessage}</p>
        )}
        {groupsStatus === 'done' && groups.length === 0 && (
          <p className="mt-4 max-w-prose text-muted">
            No groups yet. Create a named group for a trip or project, or split an
            expense with someone to start a one-to-one split.
          </p>
        )}

        {groups.length > 0 && (
          <ul className="mt-5 divide-y divide-rule rounded-3xl bg-surface px-5 shadow-lg ring-1 ring-ink/10">
            {groups.map((group) => (
              <li key={group.id}>
                <a href={`/groups/${group.id}`} className="flex items-center justify-between gap-3 py-4">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">{group.name}</span>
                    <span className="block text-sm text-muted">
                      {group.memberCount} {group.memberCount === 1 ? 'member' : 'members'}
                      {group.archivedAt ? ' · Archived' : ''}
                    </span>
                    {netsByGroup[group.id] !== undefined && (
                      <span className={`block text-sm font-medium ${netsByGroup[group.id] > 0 ? 'text-settled' : netsByGroup[group.id] < 0 ? 'text-debt' : 'text-muted'}`}>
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
      </section>
    </main>
  );
}
