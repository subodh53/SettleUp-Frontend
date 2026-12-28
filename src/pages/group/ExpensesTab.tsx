import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ApiError, apiClient, type ApiPath } from '../../api/client.ts';
import type { Category, ExpenseView, GroupMemberView } from '../../api/contracts.ts';

import { formatMoney, formatAmountForInput, parseAmountToCents } from '../../lib/money.ts';

type SplitType = 'EQUAL' | 'EXACT' | 'PERCENT';

/** Parse a percent string ("33.33", "60", "0.5") to integer basis points via string math. Null when unparseable or >100%. */
function parsePercentToBps(text: string): number | null {
  const trimmed = text.trim();
  const match = /^(\d{1,3})(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) return null;
  const whole = Number(match[1]);
  const fraction = match[2] ? Number(match[2].padEnd(2, '0')) : 0;
  const bps = whole * 100 + fraction;
  return bps <= 10000 ? bps : null;
}

/** Render basis points as a human percent for inputs: 6000 -> "60", 3333 -> "33.33", 50 -> "0.5". */
function formatBpsForInput(bps: number): string {
  const whole = Math.floor(bps / 100);
  const fraction = bps % 100;
  if (fraction === 0) return String(whole);
  return `${whole}.${String(fraction).padStart(2, '0').replace(/0$/, '')}`;
}

interface ExpensesTabProps {
  groupId: string;
  currentUserId: string;
  groupCurrency: string;
  members: GroupMemberView[];
  archived: boolean;
  onChanged: () => void;
}

const inputClass =
  'w-full rounded-xl border border-rule bg-paper/60 px-4 py-3 transition focus:border-settled focus:bg-white focus:outline-none focus:ring-2 focus:ring-settled/30';

const smallInputClass =
  'w-28 rounded-lg border border-rule bg-surface px-3 py-2 text-sm transition focus:border-settled focus:outline-none focus:ring-2 focus:ring-settled/30';

const labelClass = 'text-sm font-semibold';

function toLocalInputValue(value: Date): string {
  const local = new Date(value.getTime() - value.getTimezoneOffset() * 60_000);
  return local.toISOString().slice(0, 16);
}

function formatDate(value: string): string {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString(undefined, {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      });
}

// apiClient only substitutes {id} for GET (getById); reuse the same
// replacement for POST/PATCH/DELETE templates, casting back to ApiPath.
function byId(template: ApiPath, id: string): ApiPath {
  return template.replace('{id}', encodeURIComponent(id)) as ApiPath;
}

export function ExpensesTab({
  groupId,
  currentUserId,
  groupCurrency,
  members,
  archived,
  onChanged,
}: ExpensesTabProps) {
  const [expenses, setExpenses] = useState<ExpenseView[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [payerId, setPayerId] = useState(currentUserId);
  const [dateValue, setDateValue] = useState(() =>
    toLocalInputValue(new Date()),
  );
  const [splitType, setSplitType] = useState<SplitType>('EQUAL');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [exactAmounts, setExactAmounts] = useState<Record<string, string>>({});
  const [percentages, setPercentages] = useState<Record<string, string>>({});

  const [editing, setEditing] = useState<ExpenseView | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const formRef = useRef<HTMLDivElement>(null);

  const activeMembers = members.filter((member) => member.status === 'ACTIVE');

  function memberName(userId: string): string {
    const member = members.find((m) => m.userId === userId);
    return member ? (member.name ?? member.email) : userId;
  }

  async function refetchExpenses() {
    try {
      const fresh = await apiClient.getById<ExpenseView[]>(
        '/groups/{id}/expenses',
        groupId,
      );
      setExpenses(fresh);
      setLoadError('');
    } catch (error) {
      setLoadError(
        error instanceof ApiError ? error.message : 'Could not load expenses',
      );
    }
  }

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      apiClient.getById<ExpenseView[]>('/groups/{id}/expenses', groupId),
      apiClient.get<Category[]>('/categories'),
    ])
      .then(([expenseList, categoryList]) => {
        if (cancelled) return;
        setExpenses(expenseList);
        setCategories(categoryList);
        setCategoryId(
          (prev) =>
            prev ||
            categoryList.find((c) => c.key === 'other')?.id ||
            categoryList[0]?.id ||
            '',
        );
      })
      .catch((error: unknown) => {
        if (cancelled) return;
        setLoadError(
          error instanceof ApiError
            ? error.message
            : 'Could not load expenses',
        );
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [groupId]);

  const totalCents = parseAmountToCents(amount);
  const exactSumCents = selectedIds.reduce(
    (sum, userId) => sum + (parseAmountToCents(exactAmounts[userId] ?? '') ?? 0),
    0,
  );
  const exactSubmitDisabled =
    splitType === 'EXACT' &&
    (selectedIds.length === 0 ||
      totalCents === null ||
      totalCents <= 0 ||
      exactSumCents !== totalCents);
  const percentBpsByUser: Record<string, number | null> = Object.fromEntries(
    selectedIds.map((userId) => [
      userId,
      parsePercentToBps(percentages[userId] ?? ''),
    ]),
  );
  const percentTotalBps = selectedIds.reduce(
    (sum, userId) => sum + (percentBpsByUser[userId] ?? 0),
    0,
  );
  const percentInvalid = selectedIds.some((userId) => {
    const bps = percentBpsByUser[userId];
    return bps === null || bps <= 0;
  });
  const percentSubmitDisabled =
    splitType === 'PERCENT' &&
    (selectedIds.length === 0 ||
      totalCents === null ||
      totalCents <= 0 ||
      percentInvalid ||
      percentTotalBps !== 10000);

  function toggleParticipant(userId: string) {
    setSelectedIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  }

  function resetForm() {
    setEditing(null);
    setDescription('');
    setAmount('');
    setDateValue(toLocalInputValue(new Date()));
    setSplitType('EQUAL');
    setSelectedIds([]);
    setExactAmounts({});
    setPercentages({});
    setFormError('');
    // Keep payer and category selections as-is.
  }

  function startEdit(expense: ExpenseView) {
    setEditing(expense);
    setDescription(expense.description);
    setAmount(formatAmountForInput(expense.amountCents));
    setCategoryId(expense.categoryId);
    setPayerId(expense.paidByUserId);
    setDateValue(toLocalInputValue(new Date(expense.spentAt)));
    setSplitType(expense.splitType);
    const ordered = [...expense.splits].sort(
      (a, b) => a.position - b.position,
    );
    setSelectedIds(ordered.map((split) => split.userId));
    setExactAmounts(
      Object.fromEntries(
        ordered.map((split) => [
          split.userId,
          formatAmountForInput(split.amountCents),
        ]),
      ),
    );
    setPercentages(
      Object.fromEntries(
        ordered
          .filter((split) => split.percentageBps !== null)
          .map((split) => [
            split.userId,
            formatBpsForInput(split.percentageBps as number),
          ]),
      ),
    );
    setFormError('');
    setDeleteConfirmId(null);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError('');

    const trimmedDescription = description.trim();
    if (!trimmedDescription) {
      setFormError('Enter a description.');
      return;
    }
    if (totalCents === null || totalCents <= 0) {
      setFormError('Enter an amount greater than 0.');
      return;
    }
    if (!categoryId) {
      setFormError('Select a category.');
      return;
    }
    const spentAt = new Date(dateValue);
    if (!dateValue || Number.isNaN(spentAt.getTime())) {
      setFormError('Enter a valid date.');
      return;
    }
    if (selectedIds.length === 0) {
      setFormError('Select at least one participant.');
      return;
    }
    if (splitType === 'EXACT' && exactSumCents !== totalCents) {
      setFormError('Exact shares must add up to the total amount.');
      return;
    }
    if (splitType === 'PERCENT' && percentTotalBps !== 10000) {
      setFormError('Percentages must add up to 100%.');
      return;
    }

    const exactCents: Record<string, number> = {};
    for (const userId of selectedIds) {
      exactCents[userId] =
        parseAmountToCents(exactAmounts[userId] ?? '') ?? 0;
    }

    const body = {
      description: trimmedDescription,
      amountCents: totalCents,
      categoryId,
      paidByUserId: payerId,
      splitType,
      spentAt: spentAt.toISOString(),
      participants: selectedIds.map((userId) =>
        splitType === 'EXACT'
          ? { userId, amountCents: exactCents[userId] ?? 0 }
          : splitType === 'PERCENT'
            ? { userId, percentageBps: percentBpsByUser[userId] ?? 0 }
            : { userId },
      ),
    };

    setSubmitting(true);
    try {
      if (editing) {
        await apiClient.patch<ExpenseView>(byId('/expenses/{id}', editing.id), {
          ...body,
          version: editing.version,
        });
      } else {
        await apiClient.post<ExpenseView>(
          byId('/groups/{id}/expenses', groupId),
          body,
        );
      }
      resetForm();
      await refetchExpenses();
      onChanged();
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : editing
            ? 'Could not save this expense'
            : 'Could not add this expense',
      );
    } finally {
      setSubmitting(false);
    }
  }

  async function confirmDelete(expenseId: string) {
    setFormError('');
    setDeletingId(expenseId);
    try {
      await apiClient.delete<unknown>(byId('/expenses/{id}', expenseId));
      if (editing?.id === expenseId) {
        resetForm();
      }
      setDeleteConfirmId(null);
      await refetchExpenses();
      onChanged();
    } catch (error) {
      setFormError(
        error instanceof ApiError
          ? error.message
          : 'Could not delete this expense',
      );
    } finally {
      setDeletingId(null);
    }
  }

  function equalShares(): { userId: string; cents: number }[] {
    if (totalCents === null || totalCents <= 0 || selectedIds.length === 0) {
      return [];
    }
    const base = Math.floor(totalCents / selectedIds.length);
    const remainder = totalCents - base * selectedIds.length;
    return selectedIds.map((userId, index) => ({
      userId,
      cents: base + (index < remainder ? 1 : 0),
    }));
  }

  // Mirrors the server rule: floor(total x bps / 10000) each, leftover to the first selected.
  function percentShares(): { userId: string; cents: number }[] {
    if (
      totalCents === null ||
      totalCents <= 0 ||
      selectedIds.length === 0 ||
      percentInvalid
    ) {
      return [];
    }
    const totalBig = BigInt(totalCents);
    const amounts = selectedIds.map((userId) =>
      Number((totalBig * BigInt(percentBpsByUser[userId] as number)) / 10000n),
    );
    const assigned = amounts.reduce((acc, amount) => acc + amount, 0);
    amounts[0] += totalCents - assigned;
    return selectedIds.map((userId, index) => ({
      userId,
      cents: amounts[index],
    }));
  }

  const previewTotalCents =
    totalCents !== null && totalCents > 0 ? totalCents : 0;

  return (
    <section>
      {archived ? (
        <p className="text-muted">This group is archived and read-only.</p>
      ) : (
        <div
          ref={formRef}
          className="rounded-3xl bg-surface p-5 shadow-lg ring-1 ring-ink/10 sm:p-6"
        >
          <h3 className="text-lg font-semibold tracking-tight">
            {editing ? 'Edit expense' : 'Add an expense'}
          </h3>

          {formError && (
            <p
              role="alert"
              className="mt-4 rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
            >
              {formError}
            </p>
          )}

          <form onSubmit={handleSubmit} className="mt-4 grid gap-4">
            <div className="grid gap-1.5">
              <label htmlFor="expense-description" className={labelClass}>
                Description
              </label>
              <input
                id="expense-description"
                type="text"
                className={inputClass}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="grid gap-1.5">
                <label htmlFor="expense-amount" className={labelClass}>
                  Amount {groupCurrency}
                </label>
                <input
                  id="expense-amount"
                  type="text"
                  inputMode="decimal"
                  placeholder="0.00"
                  className={inputClass}
                  value={amount}
                  onChange={(event) => setAmount(event.target.value)}
                  onKeyDown={(event) => {
                    const key = event.key;
                    if (
                      key.length === 1 &&
                      !/[\d.,]/.test(key) &&
                      !event.ctrlKey &&
                      !event.metaKey
                    ) {
                      event.preventDefault();
                    }
                  }}
                />
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="expense-category" className={labelClass}>
                  Category
                </label>
                <select
                  id="expense-category"
                  className={inputClass}
                  value={categoryId}
                  onChange={(event) => setCategoryId(event.target.value)}
                >
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="expense-payer" className={labelClass}>
                  Paid by
                </label>
                <select
                  id="expense-payer"
                  className={inputClass}
                  value={payerId}
                  onChange={(event) => setPayerId(event.target.value)}
                >
                  {activeMembers.map((member) => (
                    <option key={member.userId} value={member.userId}>
                      {member.name ?? member.email}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid gap-1.5">
                <label htmlFor="expense-date" className={labelClass}>
                  Date
                </label>
                <input
                  id="expense-date"
                  type="datetime-local"
                  className={inputClass}
                  value={dateValue}
                  onChange={(event) => setDateValue(event.target.value)}
                />
              </div>
            </div>

            <div>
              <span className={labelClass}>Split</span>
              <div className="mt-2 flex gap-2" role="group" aria-label="Split type">
                <button
                  type="button"
                  aria-pressed={splitType === 'EQUAL'}
                  onClick={() => setSplitType('EQUAL')}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    splitType === 'EQUAL'
                      ? 'bg-settled text-paper'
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
                      ? 'bg-settled text-paper'
                      : 'bg-paper text-ink ring-1 ring-rule hover:ring-settled/40'
                  }`}
                >
                  Exact
                </button>
                <button
                  type="button"
                  aria-pressed={splitType === 'PERCENT'}
                  onClick={() => setSplitType('PERCENT')}
                  className={`rounded-full px-4 py-2 text-sm font-semibold transition ${
                    splitType === 'PERCENT'
                      ? 'bg-settled text-paper'
                      : 'bg-paper text-ink ring-1 ring-rule hover:ring-settled/40'
                  }`}
                >
                  Percentage
                </button>
              </div>
            </div>

            <fieldset>
              <legend className={labelClass}>Participants</legend>
              <ul className="mt-2 grid gap-1">
                {activeMembers.map((member) => {
                  const selectedIndex = selectedIds.indexOf(member.userId);
                  const isSelected = selectedIndex >= 0;
                  return (
                    <li
                      key={member.userId}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-xl px-3 py-2"
                    >
                      <label className="flex cursor-pointer items-center gap-3">
                        <input
                          type="checkbox"
                          data-user-id={member.userId}
                          checked={isSelected}
                          onChange={() => toggleParticipant(member.userId)}
                          className="h-4 w-4 accent-settled"
                        />
                        <span>{member.name ?? member.email}</span>
                        {isSelected && (
                          <span className="rounded-full bg-settled/10 px-2 py-0.5 text-xs font-semibold text-settled ring-1 ring-settled/20">
                            {selectedIndex + 1}
                          </span>
                        )}
                      </label>
                      {splitType === 'EXACT' && isSelected && (
                        <span className="flex items-center gap-2">
                          <label
                            htmlFor={`expense-exact-${member.userId}`}
                            className="text-sm text-muted"
                          >
                            {member.name ?? member.email}
                          </label>
                          <input
                            id={`expense-exact-${member.userId}`}
                            type="text"
                            inputMode="decimal"
                            placeholder="0.00"
                            aria-label={`Amount for ${member.name ?? member.email}`}
                            className={smallInputClass}
                            value={exactAmounts[member.userId] ?? ''}
                            onChange={(event) =>
                              setExactAmounts((prev) => ({
                                ...prev,
                                [member.userId]: event.target.value,
                              }))
                            }
                          />
                        </span>
                      )}
                      {splitType === 'PERCENT' && isSelected && (
                        <span className="flex items-center gap-2">
                          <input
                            id={`expense-percent-${member.userId}`}
                            type="text"
                            inputMode="decimal"
                            placeholder="0%"
                            aria-label={`Percentage for ${member.name ?? member.email}`}
                            className={smallInputClass}
                            value={percentages[member.userId] ?? ''}
                            onChange={(event) =>
                              setPercentages((prev) => ({
                                ...prev,
                                [member.userId]: event.target.value,
                              }))
                            }
                          />
                          <label
                            htmlFor={`expense-percent-${member.userId}`}
                            className="text-sm text-muted"
                          >
                            %
                          </label>
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            </fieldset>

            <div className="rounded-2xl bg-paper p-4 text-sm">
              {splitType === 'EQUAL' ? (
                totalCents === null || totalCents <= 0 ? (
                  <p>Enter an amount to preview the split.</p>
                ) : selectedIds.length === 0 ? (
                  <p>Select at least one participant to preview the split.</p>
                ) : (
                  <ul className="grid gap-1">
                    {equalShares().map((share) => (
                      <li key={share.userId}>
                        <span className="font-ledger tabular-nums">
                          {formatMoney(share.cents, groupCurrency)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )
              ) : splitType === 'PERCENT' ? (
                totalCents === null || totalCents <= 0 ? (
                  <p>Enter an amount to preview the split.</p>
                ) : selectedIds.length === 0 ? (
                  <p>Select at least one participant to preview the split.</p>
                ) : (
                  <>
                    <p>
                      {`Percentages sum to ${formatBpsForInput(percentTotalBps)}% of 100%.`}
                    </p>
                    {percentTotalBps < 10000 && (
                      <p className="mt-1 font-medium text-debt">
                        {`Add ${formatBpsForInput(10000 - percentTotalBps)}% more.`}
                      </p>
                    )}
                    {percentTotalBps > 10000 && (
                      <p className="mt-1 font-medium text-debt">
                        {`Remove ${formatBpsForInput(percentTotalBps - 10000)}%.`}
                      </p>
                    )}
                    {percentInvalid ? (
                      <p className="mt-1 font-medium text-debt">
                        Enter a percentage greater than 0 for every selected
                        participant.
                      </p>
                    ) : (
                      <ul className="mt-2 grid gap-1">
                        {percentShares().map((share) => (
                          <li key={share.userId}>
                            <span className="font-ledger tabular-nums">
                              {formatMoney(share.cents, groupCurrency)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </>
                )
              ) : (
                <>
                  <p>
                    {`Shares sum to ${formatMoney(exactSumCents, groupCurrency)} of ${formatMoney(previewTotalCents, groupCurrency)} total.`}
                  </p>
                  {exactSumCents < previewTotalCents && (
                    <p className="mt-1 font-medium text-debt">
                      {`Add ${formatMoney(previewTotalCents - exactSumCents, groupCurrency)} more.`}
                    </p>
                  )}
                  {exactSumCents > previewTotalCents && (
                    <p className="mt-1 font-medium text-debt">
                      {`Remove ${formatMoney(exactSumCents - previewTotalCents, groupCurrency)}.`}
                    </p>
                  )}
                </>
              )}
            </div>

            <div className="flex flex-wrap gap-3">
              <button
                type="submit"
                disabled={
                  submitting || exactSubmitDisabled || percentSubmitDisabled
                }
                className="rounded-full bg-ink px-5 py-3 font-semibold text-paper transition hover:bg-settled active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting
                  ? editing
                    ? 'Saving…'
                    : 'Adding…'
                  : editing
                    ? 'Save changes'
                    : 'Add expense'}
              </button>
              {editing && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="rounded-full px-5 py-3 font-semibold text-muted transition hover:bg-paper hover:text-ink"
                >
                  Cancel
                </button>
              )}
            </div>
          </form>
        </div>
      )}

      {loadError && (
        <p
          role="alert"
          className="mt-5 rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
        >
          {loadError}
        </p>
      )}

      {loading ? (
        <p className="mt-6 text-muted">Loading expenses…</p>
      ) : expenses.length === 0 ? (
        <p className="mt-6 text-muted">
          No expenses yet. Add the first one above.
        </p>
      ) : (
        <ul className="mt-6 divide-y divide-rule rounded-3xl bg-surface shadow-lg ring-1 ring-ink/10">
          {expenses.map((expense) => {
            const yourSplit = expense.splits.find(
              (split) => split.userId === currentUserId,
            );
            const canEdit =
              !archived &&
              expense.createdByUserId === currentUserId &&
              !expense.lockedAt;
            const confirmingDelete = deleteConfirmId === expense.id;
            return (
              <li
                key={expense.id}
                className="flex flex-wrap items-start justify-between gap-3 px-5 py-4"
              >
                <div className="min-w-0">
                  <p className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold">{expense.description}</span>
                    {expense.lockedAt && (
                      <span className="rounded-full bg-paper px-2.5 py-1 text-xs font-semibold text-muted ring-1 ring-rule">
                        Locked
                      </span>
                    )}
                  </p>
                  <p className="mt-0.5 text-sm text-muted">
                    {`${memberName(expense.paidByUserId)} paid ${formatMoney(expense.amountCents, groupCurrency)} · ${formatDate(expense.spentAt)}`}
                  </p>

                  {canEdit &&
                    (confirmingDelete ? (
                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <span className="text-sm font-medium text-debt">
                          Delete this expense?
                        </span>
                        <button
                          type="button"
                          disabled={deletingId === expense.id}
                          onClick={() => void confirmDelete(expense.id)}
                          className="rounded-full bg-debt px-3 py-1.5 text-sm font-semibold text-paper transition hover:opacity-90 disabled:cursor-wait disabled:opacity-60"
                        >
                          {deletingId === expense.id
                            ? 'Deleting…'
                            : 'Confirm delete'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === expense.id}
                          onClick={() => setDeleteConfirmId(null)}
                          className="rounded-full px-3 py-1.5 text-sm font-semibold text-muted transition hover:bg-paper hover:text-ink disabled:opacity-60"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="mt-2 flex gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(expense)}
                          className="rounded-full bg-paper px-3 py-1.5 text-sm font-semibold text-settled ring-1 ring-rule transition hover:ring-settled/40"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmId(expense.id)}
                          className="rounded-full bg-paper px-3 py-1.5 text-sm font-semibold text-debt ring-1 ring-rule transition hover:ring-debt/40"
                        >
                          Delete
                        </button>
                      </div>
                    ))}
                </div>

                <div className="shrink-0 text-right">
                  <p className="font-ledger font-semibold tabular-nums">
                    {formatMoney(expense.amountCents, groupCurrency)}
                  </p>
                  {yourSplit && (
                    <p className="text-sm text-muted">
                      {`Your share ${formatMoney(yourSplit.amountCents, groupCurrency)}`}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
