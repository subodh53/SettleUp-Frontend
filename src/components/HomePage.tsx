import { useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiClient, type ApiPath } from '../api/client.ts';
import { PersonPicker } from './PersonPicker.tsx';
import type {
  BalanceView,
  Category,
  ExpenseView,
  GroupSummary,
  InvitationCreated,
  UserProfile,
  UserSearchResult,
} from '../api/contracts.ts';
import { formatMoney, parseAmountToCents } from '../lib/money.ts';
import { CURRENCIES } from '../lib/currencies.ts';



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
  const [createCurrency, setCreateCurrency] = useState(user.defaultCurrency || 'EUR');
  const [createStatus, setCreateStatus] = useState<FormStatus>('idle');
  const [createMessage, setCreateMessage] = useState('');

  // Quick split
  const [splitDescription, setSplitDescription] = useState('');
  const [splitAmount, setSplitAmount] = useState('');
  const [splitType, setSplitType] = useState<'EQUAL' | 'EXACT'>('EQUAL');
  const [otherShare, setOtherShare] = useState('');
  const [splitCategoryId, setSplitCategoryId] = useState<string>('');
  const [splitCategories, setSplitCategories] = useState<Category[]>([]);
  const [selectedPerson, setSelectedPerson] = useState<UserSearchResult | null>(null);
  const [splitStatus, setSplitStatus] = useState<FormStatus>('idle');
  const [splitMessage, setSplitMessage] = useState('');

  const userId = user.id;
  const profileCurrency = user.defaultCurrency || 'EUR';
  // Q16: an existing DIRECT thread with the selected person keeps/adopts its
  // own currency, so label and preview in that currency; otherwise the
  // creator's profile currency is effective.
  const effectiveCurrency =
    (selectedPerson
      ? groups.find(
          (g) => g.type === 'DIRECT' && g.directOtherUserId === selectedPerson.id,
        )?.currency
      : undefined) ?? profileCurrency;
  // Compute per-currency net subtotals from groups + netsByGroup
  const netByCurrency = new Map<string, number>();
  for (const group of groups) {
    const net = netsByGroup[group.id];
    if (net !== undefined) {
      netByCurrency.set(group.currency, (netByCurrency.get(group.currency) ?? 0) + net);
    }
  }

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

  useEffect(() => {
    if (activeAction === 'split') {
      loadSplitCategories();
    }
  }, [activeAction]);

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
      const group = await apiClient.post<GroupSummary>('/groups', {
        name,
        currency: createCurrency || profileCurrency,
      });
      window.location.assign(`/groups/${group.id}`);
    } catch (error) {
      setCreateMessage(
        error instanceof ApiError ? error.message : 'Could not create the group',
      );
      setCreateStatus('error');
    }
  }

  async function invitePerson(email: string): Promise<UserSearchResult> {
    const created = await apiClient.post<InvitationCreated>('/invitations', { email });
    return { id: created.id, email: created.email, name: null, status: 'INVITED' };
  }

  async function loadSplitCategories() {
    try {
      const categories = await apiClient.get<Category[]>('/categories');
      setSplitCategories(categories);
      if (splitCategoryId === '' && categories.length > 0) {
        setSplitCategoryId(categories.find((c) => c.key === 'other')?.id ?? categories[0]?.id);
      }
    } catch {
      // Ignore; the split expense path will report its own error.
    }
  }

  async function splitExpense(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const description = splitDescription.trim();
    const amountCents = parseAmountToCents(splitAmount);
    if (!description) {
      setSplitMessage('Add a description for this expense.');
      setSplitStatus('error');
      return;
    }
    if (amountCents === null || amountCents <= 0) {
      setSplitMessage('Enter an amount greater than zero.');
      setSplitStatus('error');
      return;
    }
    if (!selectedPerson) {
      setSplitMessage('Choose who you are splitting with.');
      setSplitStatus('error');
      return;
    }
    let otherShareCents: number | null = null;
    if (splitType === 'EXACT') {
      otherShareCents = parseAmountToCents(otherShare);
      if (otherShareCents === null || otherShareCents <= 0 || otherShareCents >= amountCents) {
        setSplitMessage(
          'Enter their share — must be greater than 0 and less than the total amount.',
        );
        setSplitStatus('error');
        return;
      }
    }
    setSplitStatus('loading');
    setSplitMessage('');
    try {
      const person = selectedPerson;
      if (person.id === userId) {
        setSplitMessage('You cannot split an expense with yourself.');
        setSplitStatus('error');
        return;
      }
      const group = await apiClient.post<GroupSummary>('/groups', { otherUserId: person.id });
      const categoryId = (splitCategoryId || splitCategories.find((c) => c.key === 'other')?.id) ?? splitCategories[0]?.id;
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
        splitType,
        spentAt: new Date().toISOString(),
        participants:
          splitType === 'EXACT' && otherShareCents !== null
            ? [
                { userId, amountCents: amountCents - otherShareCents },
                { userId: person.id, amountCents: otherShareCents },
              ]
            : [{ userId }, { userId: person.id }],
      });
      window.location.assign(`/groups/${group.id}`);
    } catch (error) {
      setSplitMessage(error instanceof ApiError ? error.message : 'Could not split this expense');
      setSplitStatus('error');
    }
  }

  const previewAmountCents = parseAmountToCents(splitAmount);
  const previewOtherCents = splitType === 'EXACT' ? parseAmountToCents(otherShare) : null;
  const previewValid =
    previewAmountCents !== null &&
    previewAmountCents > 0 &&
    (splitType === 'EQUAL' ||
      (previewOtherCents !== null &&
        previewOtherCents > 0 &&
        previewOtherCents < previewAmountCents));
  const fmtCents = (cents: number) => formatMoney(cents, effectiveCurrency);
  const previewYourCents =
    previewValid && previewAmountCents !== null
      ? splitType === 'EXACT' && previewOtherCents !== null
        ? previewAmountCents - previewOtherCents
        : Math.floor(previewAmountCents / 2) + (previewAmountCents % 2)
      : null;
  const previewOtherShareCents =
    previewValid && previewAmountCents !== null && previewYourCents !== null
      ? previewAmountCents - previewYourCents
      : null;

  return (
    <main>
      <section className="mt-8 rounded-3xl bg-ink p-8 text-paper shadow-xl sm:p-10">
        <p className="text-sm text-paper/60">Net across yourrrrr groups</p>
        {balancesLoaded ? (
          <>
            <p className="animate-reveal mt-2 font-ledger text-5xl leading-none tracking-tight tabular-nums sm:text-6xl">
              {netByCurrency.size > 0 && (
                // Per-currency subtotals: e.g. "€24.00 owed · $10.00 owed"
                [...netByCurrency.entries()]
                  .sort(([a], [b]) => a.localeCompare(b))
                  .map(([currency, cents]) => formatMoney(cents, currency))
                  .join(' · ')
              )}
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
            <div className="grid gap-1.5">
              <label htmlFor="create-group-currency" className="text-sm font-semibold">Currency</label>
              <select
                id="create-group-currency"
                className={inputClass}
                value={createCurrency}
                onChange={(e) => setCreateCurrency(e.target.value)}
              >
                {CURRENCIES.map((option) => (
                  <option key={option.code} value={option.code}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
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
              <input id="split-amount" required type="text" inputMode="decimal" placeholder="24.00" className={inputClass} value={splitAmount} onChange={(e) => setSplitAmount(e.target.value)} onKeyDown={(e) => { const k = e.key; if (k.length === 1 && !/[\d.,]/.test(k) && !e.ctrlKey && !e.metaKey) e.preventDefault(); }} />
            </div>
            <div className="grid gap-1.5">
              <label htmlFor="split-category" className="text-sm font-semibold">Category</label>
              <select id="split-category" className={inputClass} value={splitCategoryId} onChange={(e) => setSplitCategoryId(e.target.value)}>
                {splitCategories.map((category) => (
                  <option key={category.id} value={category.id}>{category.name}</option>
                ))}
              </select>
            </div>
            {selectedPerson ? (
              <div className="grid gap-1.5">
                <span className="text-sm font-semibold">Split with</span>
                <p className="flex items-center justify-between gap-3 rounded-xl bg-settled/10 px-4 py-3 ring-1 ring-settled/20">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-settled">
                      {selectedPerson.name ?? selectedPerson.email}
                    </span>
                    <span className="block truncate text-sm text-muted">
                      {selectedPerson.email}
                      {selectedPerson.status === 'INVITED' ? ' · Invited' : ''}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-label="Clear selected person"
                    onClick={() => setSelectedPerson(null)}
                    className="shrink-0 rounded-full px-3 py-1 text-sm font-semibold text-settled transition hover:bg-settled/15"
                  >
                    Change
                  </button>
                </p>
              </div>
            ) : (
              <PersonPicker
                id="split-person"
                label="Split with"
                placeholder="Search by name or email"
                excludeIds={new Set([userId])}
                disabled={splitStatus === 'loading'}
                onSelect={(person) => {
                  setSelectedPerson(person);
                  setSplitMessage('');
                  setSplitStatus('idle');
                }}
                onInvite={invitePerson}
              />
            )}
            <div>
              <span className="text-sm font-semibold">Split</span>
              <div className="mt-2 flex gap-2" role="group" aria-label="Split type">
                <button
                  type="button"
                  aria-pressed={splitType === 'EQUAL'}
                  onClick={() => setSplitType('EQUAL')}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    splitType === 'EQUAL'
                      ? 'bg-settled text-white'
                      : 'bg-paper text-ink ring-1 ring-rule hover:ring-settled/40'
                  }`}
                >
                  Equal
                </button>
                <button
                  type="button"
                  aria-pressed={splitType === 'EXACT'}
                  onClick={() => setSplitType('EXACT')}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    splitType === 'EXACT'
                      ? 'bg-settled text-white'
                      : 'bg-paper text-ink ring-1 ring-rule hover:ring-settled/40'
                  }`}
                >
                  Exact
                </button>
              </div>
            </div>
            {splitType === 'EXACT' && (
              <div className="grid gap-1.5">
                <label htmlFor="split-other-share" className="text-sm font-semibold">
                  {selectedPerson
                    ? `${selectedPerson.name ?? selectedPerson.email}’s share`
                    : 'Their share'}
                </label>
                <input
                  id="split-other-share"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  className={inputClass}
                  value={otherShare}
                  onChange={(e) => setOtherShare(e.target.value)}
                  onKeyDown={(e) => { const k = e.key; if (k.length === 1 && !/[\d.,]/.test(k) && !e.ctrlKey && !e.metaKey) e.preventDefault(); }}
                />
              </div>
            )}
            <p className="text-sm text-muted" role="status">
              {previewValid && previewYourCents !== null && previewOtherShareCents !== null
                ? `You ${fmtCents(previewYourCents)} · ${
                    selectedPerson
                      ? (selectedPerson.name ?? selectedPerson.email)
                      : 'them'
                  } ${fmtCents(previewOtherShareCents)}`
                : splitType === 'EXACT'
                  ? 'Enter the total and their share to preview the split.'
                  : 'Enter an amount to preview the split.'}
            </p>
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
                        {formatMoney(netsByGroup[group.id], group.currency)}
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
