import { useEffect, useState, type MouseEvent } from 'react';
import { ApiError, apiClient, type ApiPath } from '../../api/client.ts';
import type {
  BalanceView,
  SettlementPreview,
  SettlementResult,
} from '../../api/contracts.ts';

interface SettleUpDialogProps {
  groupId: string;
  open: boolean;
  onClose: () => void;
  onSettled: () => void;
}

function fmt(cents: number): string {
  const sign = cents < 0 ? '-' : '';
  return `${sign}$${(Math.abs(cents) / 100).toFixed(2)}`;
}

// apiClient only substitutes {id} for GET (getById); reuse the same
// replacement for the POST template, casting back to ApiPath.
function byId(template: ApiPath, id: string): ApiPath {
  return template.replace('{id}', encodeURIComponent(id)) as ApiPath;
}

export function SettleUpDialog({
  groupId,
  open,
  onClose,
  onSettled,
}: SettleUpDialogProps) {
  const [preview, setPreview] = useState<SettlementPreview | null>(null);
  const [balances, setBalances] = useState<BalanceView[]>([]);
  const [executing, setExecuting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    Promise.all([
      apiClient.getById<SettlementPreview>(
        '/groups/{id}/settlements/preview',
        groupId,
      ),
      apiClient.getById<BalanceView[]>('/groups/{id}/balances', groupId),
    ])
      .then(([previewData, balanceData]) => {
        if (cancelled) return;
        setPreview(previewData);
        setBalances(balanceData);
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setError(
          err instanceof ApiError
            ? err.message
            : 'Could not load the settlement preview',
        );
      });
    return () => {
      cancelled = true;
    };
  }, [open, groupId]);

  useEffect(() => {
    if (!open) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose();
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  function nameFor(userId: string): string {
    const balance = balances.find((b) => b.userId === userId);
    return balance ? (balance.name ?? balance.email) : userId;
  }

  async function confirmSettle() {
    setExecuting(true);
    setError('');
    try {
      await apiClient.post<SettlementResult>(
        byId('/groups/{id}/settlements', groupId),
        { requestId: crypto.randomUUID() },
      );
      onSettled();
      onClose();
    } catch (err) {
      setError(
        err instanceof ApiError ? err.message : 'Could not settle up',
      );
    } finally {
      setExecuting(false);
    }
  }

  if (!open) return null;

  const transfers = preview?.transfers ?? [];
  const showLoading = preview === null && !error;
  const noTransfers = transfers.length === 0;

  function onOverlayClick(event: MouseEvent<HTMLDivElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <div
      onClick={onOverlayClick}
      className="fixed inset-0 z-50 flex items-end justify-center bg-ink/50 p-4 sm:items-center"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="settle-up-title"
        onClick={(event) => event.stopPropagation()}
        className="w-full max-w-md rounded-3xl bg-surface p-6 shadow-xl"
      >
        <h2
          id="settle-up-title"
          className="text-xl font-semibold tracking-tight"
        >
          Settle up
        </h2>

        {error && (
          <p
            role="alert"
            className="mt-4 rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
          >
            {error}
          </p>
        )}

        <div className="mt-4">
          {showLoading ? (
            <p className="text-muted">Loading settlement preview…</p>
          ) : noTransfers ? (
            <p className="text-muted">
              Nothing to settle right now. Your balance is already even.
            </p>
          ) : (
            <ul className="divide-y divide-rule">
              {transfers.map((transfer, index) => (
                <li
                  key={`${transfer.fromUserId}-${transfer.toUserId}-${transfer.amountCents}-${index}`}
                  className="py-3"
                >
                  <span className="font-ledger tabular-nums">
                    {`${nameFor(transfer.fromUserId)} pays ${nameFor(transfer.toUserId)} ${fmt(transfer.amountCents)}`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <p className="mt-4 text-sm text-muted">
          Confirming settles your balance and locks past expenses involving
          you for everyone in this group.
        </p>

        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="rounded-full px-5 py-3 font-semibold text-muted transition hover:bg-paper hover:text-ink"
          >
            Cancel
          </button>
          <button
            type="button"
            disabled={showLoading || executing || noTransfers}
            onClick={() => void confirmSettle()}
            className="rounded-full bg-ink px-5 py-3 font-semibold text-paper transition hover:bg-settled active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-60"
          >
            {executing ? 'Settling…' : 'Confirm settle'}
          </button>
        </div>
      </div>
    </div>
  );
}
