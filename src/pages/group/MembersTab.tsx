import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { ApiError, apiClient, type ApiPath } from '../../api/client.ts';
import type {
  BalanceView,
  GroupDetail,
  GroupMemberView,
  InvitationCreated,
  UserSearchResult,
} from '../../api/contracts.ts';
import { PersonPicker } from '../../components/PersonPicker.tsx';

type Status = 'loading' | 'done' | 'error';

const inputClass =
  'w-full rounded-xl border border-rule bg-surface px-4 py-3 transition focus:border-settled focus:outline-none focus:ring-2 focus:ring-settled/30';

// '/groups/{id}/members/{userId}' is in the generated ApiPath union; the
// template replacement widens it to string, so cast the filled path back.
function memberPath(groupId: string, userId: string): ApiPath {
  return '/groups/{id}/members/{userId}'
    .replace('{id}', encodeURIComponent(groupId))
    .replace('{userId}', encodeURIComponent(userId)) as ApiPath;
}

// '/groups/{id}/members' is in the generated ApiPath union; the template
// replacement widens it to string, so cast the filled path back.
function membersPath(groupId: string): ApiPath {
  return '/groups/{id}/members'.replace(
    '{id}',
    encodeURIComponent(groupId),
  ) as ApiPath;
}

function StatusChip({ status }: { status: GroupMemberView['status'] }) {
  return (
    <span
      className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
        status === 'ACTIVE'
          ? 'bg-settled/10 text-settled'
          : 'bg-paper text-muted ring-1 ring-rule'
      }`}
    >
      {status === 'ACTIVE' ? 'Active' : 'Invited'}
    </span>
  );
}

export function MembersTab({
  groupId,
  currentUserId,
  archived,
  onChanged,
}: {
  groupId: string;
  currentUserId: string;
  archived: boolean;
  onChanged: () => void;
}) {
  const [status, setStatus] = useState<Status>('loading');
  const [detail, setDetail] = useState<GroupDetail | null>(null);
  const [balances, setBalances] = useState<BalanceView[]>([]);
  const [message, setMessage] = useState('');

  const [removingUserId, setRemovingUserId] = useState<string | null>(null);
  const [removingBusyId, setRemovingBusyId] = useState<string | null>(null);
  const [removeError, setRemoveError] = useState('');

  const [selected, setSelected] = useState<UserSearchResult | null>(null);
  const [promoteName, setPromoteName] = useState('');
  const [addingId, setAddingId] = useState<string | null>(null);
  const [addError, setAddError] = useState('');
  const [addSuccess, setAddSuccess] = useState('');

  const fetchAll = useCallback(
    () =>
      Promise.all([
        apiClient.getById<GroupDetail>('/groups/{id}', groupId),
        apiClient.getById<BalanceView[]>('/groups/{id}/balances', groupId),
      ]),
    [groupId],
  );

  const load = useCallback(async () => {
    try {
      const [loadedDetail, loadedBalances] = await fetchAll();
      setDetail(loadedDetail);
      setBalances(loadedBalances);
      setStatus('done');
    } catch (error) {
      setMessage(
        error instanceof ApiError ? error.message : 'Could not load members',
      );
      setStatus('error');
    }
  }, [fetchAll]);

  useEffect(() => {
    let cancelled = false;
    fetchAll()
      .then(([loadedDetail, loadedBalances]) => {
        if (cancelled) return;
        setDetail(loadedDetail);
        setBalances(loadedBalances);
        setStatus('done');
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setMessage(
          error instanceof ApiError
            ? error.message
            : 'Could not load members',
        );
        setStatus('error');
      });
    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

  if (status === 'loading') {
    return <p className="text-muted">Loading members…</p>;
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

  if (!detail) {
    return null;
  }

  const isArchived = archived || detail.archivedAt !== null;
  const activeCount = detail.members.filter((m) => !m.leftAt).length;
  const promoting = detail.type === 'DIRECT' && activeCount === 2;
  const balanceByUserId = new Map<string, number>();
  for (const balance of balances) {
    balanceByUserId.set(
      balance.userId,
      (balanceByUserId.get(balance.userId) ?? 0) + balance.netCents,
    );
  }
  const activeMemberIds = new Set(
    detail.members.filter((m) => !m.leftAt).map((m) => m.userId),
  );
  const excludeIds = new Set<string>([...activeMemberIds, currentUserId]);

  async function confirmRemove(member: GroupMemberView) {
    setRemovingBusyId(member.userId);
    setRemoveError('');
    try {
      await apiClient.delete<unknown>(memberPath(groupId, member.userId));
      setRemovingUserId(null);
      onChanged();
      await load();
    } catch (error) {
      setRemoveError(
        error instanceof ApiError
          ? error.message
          : 'Could not remove this member',
      );
    } finally {
      setRemovingBusyId(null);
    }
  }

  async function invitePerson(email: string): Promise<UserSearchResult> {
    // No groupId: adding goes through addMember below so DIRECT-promotion applies.
    const created = await apiClient.post<InvitationCreated>('/invitations', { email });
    return { id: created.id, email: created.email, name: null, status: 'INVITED' };
  }

  async function addMember(
    person: UserSearchResult,
    promotingNow: boolean,
    nameValue: string,
  ) {
    setAddingId(person.id);
    setAddError('');
    setAddSuccess('');
    try {
      await apiClient.post<unknown, { userId: string; name?: string }>(
        membersPath(groupId),
        {
          userId: person.id,
          ...(promotingNow && nameValue.trim() ? { name: nameValue } : {}),
        },
      );
      setSelected(null);
      setAddSuccess(`${person.name ?? person.email} added to the group.`);
      onChanged();
      await load();
    } catch (error) {
      setAddError(
        error instanceof ApiError
          ? error.message
          : 'Could not add this member',
      );
    } finally {
      setAddingId(null);
    }
  }

  function handleAddClick(person: UserSearchResult) {
    setAddError('');
    setAddSuccess('');
    if (promoting) {
      setSelected(person);
      setPromoteName(detail?.name ?? '');
      return;
    }
    void addMember(person, false, '');
  }

  async function submitPromoted(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    await addMember(selected, true, promoteName);
  }

  return (
    <div>
      {removeError && (
        <p
          role="alert"
          className="mb-5 max-w-lg rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
        >
          {removeError}
        </p>
      )}

      {detail.members.length === 0 ? (
        <p className="text-muted">No members yet.</p>
      ) : (
        <ul className="divide-y divide-rule rounded-3xl bg-surface px-5 shadow-lg ring-1 ring-ink/10">
          {detail.members.map((member) => {
            const displayName = member.name ?? member.email;
            const balanceCents = balanceByUserId.get(member.userId) ?? 0;
            const canRemove =
              !isArchived && member.status === 'ACTIVE' && !member.leftAt;
            const confirming = removingUserId === member.userId;
            return (
              <li
                key={member.userId + member.joinedAt}
                className="py-4"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-semibold">{displayName}</p>
                    <p className="truncate text-sm text-muted">
                      {member.email}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {member.leftAt && (
                      <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-muted ring-1 ring-rule">
                        Left
                      </span>
                    )}
                    <StatusChip status={member.status} />
                    {canRemove && !confirming && (
                      <button
                        type="button"
                        disabled={balanceCents !== 0}
                        title={
                          balanceCents !== 0
                            ? 'Only members with a zero balance can leave'
                            : undefined
                        }
                        onClick={() => {
                          setRemoveError('');
                          setRemovingUserId(member.userId);
                        }}
                        className="text-sm font-semibold text-debt transition hover:text-ink disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                </div>
                {confirming && (
                  <div className="mt-3 flex flex-wrap items-center gap-3">
                    <p className="text-sm">
                      Remove {displayName}? They can rejoin later.
                    </p>
                    <button
                      type="button"
                      disabled={removingBusyId === member.userId}
                      onClick={() => void confirmRemove(member)}
                      className="rounded-full bg-debt px-4 py-2 text-sm font-semibold text-paper transition hover:opacity-85 disabled:cursor-wait disabled:opacity-60"
                    >
                      {removingBusyId === member.userId
                        ? 'Removing…'
                        : 'Confirm remove'}
                    </button>
                    <button
                      type="button"
                      disabled={removingBusyId === member.userId}
                      onClick={() => setRemovingUserId(null)}
                      className="rounded-full px-4 py-2 text-sm font-semibold ring-1 ring-rule transition hover:bg-paper disabled:cursor-wait disabled:opacity-60"
                    >
                      Cancel
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {isArchived ? (
        <p className="mt-8 text-muted">This group is archived and read-only.</p>
      ) : (
        <section className="mt-8">
          <h3 className="text-xl font-semibold tracking-tight">Add a member</h3>
          {!selected && (
            <div className="mt-4 max-w-lg">
              <PersonPicker
                id="member-search-input"
                label="Search people to add"
                placeholder="Search by name or email"
                excludeIds={excludeIds}
                onSelect={handleAddClick}
                onInvite={invitePerson}
                inviteLabelForEmail={(email) => `Invite ${email} and add them to the group`}
              />
            </div>
          )}

          {selected && promoting && (
            <div className="mt-6 max-w-lg rounded-2xl bg-settled/10 px-4 py-4 ring-1 ring-settled/20">
              <p className="text-sm font-medium text-settled">
                Adding a third person turns this one-to-one split into a
                group.
              </p>
              <form onSubmit={submitPromoted} className="mt-4">
                <label
                  htmlFor="promote-name"
                  className="block text-sm font-semibold"
                >
                  Group name
                </label>
                <input
                  id="promote-name"
                  className={`${inputClass} mt-2`}
                  value={promoteName}
                  onChange={(event) => setPromoteName(event.target.value)}
                />
                <div className="mt-4 flex gap-3">
                  <button
                    type="submit"
                    disabled={addingId === selected.id}
                    className="shrink-0 rounded-full bg-ink px-5 py-2.5 font-semibold text-paper transition hover:bg-settled disabled:cursor-wait disabled:opacity-60"
                  >
                    {addingId === selected.id ? 'Adding…' : 'Add to group'}
                  </button>
                  <button
                    type="button"
                    disabled={addingId === selected.id}
                    onClick={() => setSelected(null)}
                    className="shrink-0 rounded-full px-5 py-2.5 font-semibold ring-1 ring-rule transition hover:bg-surface disabled:cursor-wait disabled:opacity-60"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            </div>
          )}

          {addSuccess && (
            <p
              role="status"
              className="mt-5 max-w-lg rounded-2xl bg-settled/10 px-4 py-3 text-sm font-medium text-settled ring-1 ring-settled/20"
            >
              {addSuccess}
            </p>
          )}
          {addError && (
            <p
              role="alert"
              className="mt-5 max-w-lg rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
            >
              {addError}
            </p>
          )}
        </section>
      )}
    </div>
  );
}
