import { useEffect, useRef, useState } from 'react';
import { ApiError, apiClient } from '../api/client.ts';
import type { UserSearchResult } from '../api/contracts.ts';

const inputClass =
  'w-full rounded-xl border border-rule bg-surface px-4 py-3 transition focus:border-settled focus:outline-none focus:ring-2 focus:ring-settled/30';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function meetsMinimum(query: string): boolean {
  const trimmed = query.trim();
  return trimmed.includes('@') || trimmed.length >= 2;
}

export interface PersonPickerProps {
  id: string;
  label: string;
  placeholder?: string;
  excludeIds?: ReadonlySet<string>;
  onSelect: (person: UserSearchResult) => void;
  onInvite?: (email: string) => Promise<UserSearchResult>;
  inviteLabelForEmail?: (email: string) => string;
  disabled?: boolean;
}

export function PersonPicker({
  id,
  label,
  placeholder = 'Search by name or email',
  excludeIds,
  onSelect,
  onInvite,
  inviteLabelForEmail,
  disabled = false,
}: PersonPickerProps) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSearchResult[]>([]);
  const [status, setStatus] = useState<'idle' | 'searching' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [ inviting, setInviting ] = useState(false);
  const seqRef = useRef(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const trimmed = query.trim();
  const visibleResults = results.filter((p) => !excludeIds?.has(p.id));
  const showInvite =
    Boolean(onInvite) && status === 'done' && visibleResults.length === 0 && EMAIL_RE.test(trimmed);
  const optionCount = visibleResults.length + (showInvite ? 1 : 0);
  const listboxId = `${id}-listbox`;

  useEffect(() => {
    if (!meetsMinimum(query)) {
      seqRef.current += 1;
      return;
    }
    const seq = ++seqRef.current;
    const timer = setTimeout(() => {
      setStatus('searching');
      setMessage('');
      apiClient
        .get<UserSearchResult[]>('/users/search', { q: trimmed })
        .then((found) => {
          if (seq !== seqRef.current) return;
          setResults(found);
          setStatus('done');
          setHighlight(0);
          setOpen(true);
        })
        .catch((error: unknown) => {
          if (seq !== seqRef.current) return;
          setResults([]);
          setStatus('error');
          setMessage(
            error instanceof ApiError ? error.message : 'Could not search for that person',
          );
          setOpen(true);
        });
    }, 300);
    return () => clearTimeout(timer);
  }, [query, trimmed]);

  function choose(person: UserSearchResult) {
    seqRef.current += 1;
    setQuery('');
    setResults([]);
    setStatus('idle');
    setMessage('');
    setOpen(false);
    onSelect(person);
  }

  async function invite() {
    if (!onInvite || inviting) return;
    setInviting(true);
    setMessage('');
    try {
      const person = await onInvite(trimmed);
      choose(person);
    } catch (error) {
      setMessage(error instanceof ApiError ? error.message : 'Could not invite that email');
      setStatus('error');
      setOpen(true);
    } finally {
      setInviting(false);
    }
  }

  function activate(index: number) {
    if (index < visibleResults.length) {
      choose(visibleResults[index]);
    } else if (showInvite) {
      void invite();
    }
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'ArrowDown' && optionCount > 0) {
      event.preventDefault();
      setOpen(true);
      setHighlight((h) => (h + 1) % optionCount);
    } else if (event.key === 'ArrowUp' && optionCount > 0) {
      event.preventDefault();
      setOpen(true);
      setHighlight((h) => (h - 1 + optionCount) % optionCount);
    } else if (event.key === 'Enter' && open && optionCount > 0) {
      event.preventDefault();
      activate(highlight);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  const panelOpen = open && meetsMinimum(query);

  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <div
        className="relative"
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setOpen(false);
          }
        }}
      >
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-expanded={panelOpen}
          aria-controls={listboxId}
          aria-activedescendant={
            panelOpen && optionCount > 0 ? `${id}-option-${highlight}` : undefined
          }
          aria-autocomplete="list"
          autoComplete="off"
          disabled={disabled}
          placeholder={placeholder}
          className={inputClass}
          value={query}
          onChange={(event) => {
            const value = event.target.value;
            setQuery(value);
            setHighlight(0);
            setOpen(true);
            if (!meetsMinimum(value)) {
              seqRef.current += 1;
              setResults([]);
              setStatus('idle');
              setMessage('');
            }
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={onKeyDown}
        />
        {panelOpen && (
          <div
            id={listboxId}
            role="listbox"
            aria-label={`${label} suggestions`}
            className="absolute inset-x-0 top-full z-20 mt-2 max-h-72 overflow-y-auto divide-y divide-rule rounded-2xl bg-surface shadow-xl ring-1 ring-ink/10"
          >
            {status === 'searching' && (
              <p role="status" className="px-4 py-3 text-sm text-muted">
                Searching…
              </p>
            )}
            {status === 'error' && (
              <p role="alert" className="px-4 py-3 text-sm font-medium text-debt">
                {message}
              </p>
            )}
            {status === 'done' && visibleResults.length === 0 && !showInvite && (
              <p role="status" className="px-4 py-3 text-sm text-muted">
                No one matches “{trimmed}”
              </p>
            )}
            {status === 'done' &&
              visibleResults.map((person, index) => (
                <button
                  key={person.id}
                  id={`${id}-option-${index}`}
                  type="button"
                  role="option"
                  aria-selected={highlight === index}
                  onMouseEnter={() => setHighlight(index)}
                  onMouseDown={(event) => {
                    event.preventDefault();
                    choose(person);
                  }}
                  className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition ${
                    highlight === index ? 'bg-settled/10' : 'hover:bg-paper'
                  }`}
                >
                  <span className="min-w-0">
                    <span className="block truncate font-semibold">
                      {person.name ?? person.email}
                    </span>
                    <span className="block truncate text-sm text-muted">{person.email}</span>
                  </span>
                  <span
                    className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${
                      person.status === 'ACTIVE'
                        ? 'bg-settled/10 text-settled'
                        : 'bg-paper text-muted ring-1 ring-rule'
                    }`}
                  >
                    {person.status === 'ACTIVE' ? 'Active' : 'Invited'}
                  </span>
                </button>
              ))}
            {showInvite && (
              <button
                id={`${id}-option-${visibleResults.length}`}
                type="button"
                role="option"
                aria-selected={highlight === visibleResults.length}
                disabled={inviting}
                onMouseEnter={() => setHighlight(visibleResults.length)}
                onMouseDown={(event) => {
                  event.preventDefault();
                  void invite();
                }}
                className={`block w-full px-4 py-3 text-left text-sm font-semibold text-settled transition disabled:opacity-60 ${
                  highlight === visibleResults.length ? 'bg-settled/10' : 'hover:bg-paper'
                }`}
              >
                {inviting
                  ? 'Inviting…'
                  : inviteLabelForEmail
                    ? inviteLabelForEmail(trimmed)
                    : `Invite ${trimmed} and split with them`}
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
