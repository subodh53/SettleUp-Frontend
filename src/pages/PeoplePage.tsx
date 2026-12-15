import { useState, type FormEvent } from 'react';
import { ApiError, apiClient } from '../api/client.ts';
import type {
  InvitationCreated,
  UserSearchResult,
} from '../api/contracts.ts';

type SearchStatus = 'idle' | 'loading' | 'done' | 'error';
type InviteStatus = 'idle' | 'loading' | 'success' | 'error';

const inputClass =
  'w-full rounded-xl border border-rule bg-surface px-4 py-3 transition focus:border-settled focus:outline-none focus:ring-2 focus:ring-settled/30';

function StatusChip({ status }: { status: UserSearchResult['status'] }) {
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

export function PeoplePage() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<UserSearchResult[]>([]);
  const [searchStatus, setSearchStatus] = useState<SearchStatus>('idle');
  const [searchMessage, setSearchMessage] = useState('');

  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteStatus, setInviteStatus] = useState<InviteStatus>('idle');
  const [inviteMessage, setInviteMessage] = useState('');

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = query.trim();
    if (!trimmed.includes('@') && trimmed.length < 2) {
      setSearchMessage('Enter at least 2 characters or a full email address.');
      setSearchStatus('error');
      return;
    }
    setSearchStatus('loading');
    setSearchMessage('');
    try {
      const found = await apiClient.get<UserSearchResult[]>('/users/search', {
        q: trimmed,
      });
      setResults(found);
      setSearchStatus('done');
    } catch (error) {
      setResults([]);
      setSearchMessage(
        error instanceof ApiError ? error.message : 'Search failed',
      );
      setSearchStatus('error');
    }
  }

  async function invite(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setInviteStatus('loading');
    setInviteMessage('');
    try {
      const created = await apiClient.post<InvitationCreated>('/invitations', {
        email: inviteEmail,
      });
      setInviteMessage(
        `Invitation sent to ${created.email}. We emailed them a link to join.`,
      );
      setInviteStatus('success');
      setInviteEmail('');
    } catch (error) {
      setInviteMessage(
        error instanceof ApiError ? error.message : 'Could not send the invitation',
      );
      setInviteStatus('error');
    }
  }

  return (
    <main>
      <section className="py-10">
        <h1 className="text-2xl font-semibold tracking-tight">People</h1>
        <p className="mt-1 max-w-prose text-muted">
          Find someone you know, or invite them by email. They will set a name and
          password from the invite link.
        </p>

        <form onSubmit={search} className="mt-6 flex max-w-lg gap-3">
          <input
            id="people-search-input"
            aria-label="Search people"
            placeholder="Search by name or email"
            className={inputClass}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
          <button
            type="submit"
            disabled={searchStatus === 'loading'}
            className="shrink-0 rounded-full bg-ink px-5 py-3 font-semibold text-paper transition hover:bg-settled disabled:cursor-wait disabled:opacity-60"
          >
            {searchStatus === 'loading' ? 'Searching…' : 'Search'}
          </button>
        </form>

        {searchStatus === 'error' && (
          <p
            role="alert"
            className="mt-5 max-w-lg rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
          >
            {searchMessage}
          </p>
        )}

        {searchStatus === 'done' && results.length === 0 && (
          <p className="mt-6 max-w-lg text-muted">
            No one matches “{query.trim()}” yet. Try an email address, or invite
            them below.
          </p>
        )}

        {results.length > 0 && (
          <ul className="mt-6 max-w-lg divide-y divide-rule rounded-3xl bg-surface px-5 shadow-lg ring-1 ring-ink/10">
            {results.map((person) => (
              <li
                key={person.id}
                className="flex items-center justify-between gap-3 py-4"
              >
                <div className="min-w-0">
                  <p className="truncate font-semibold">
                    {person.name ?? person.email}
                  </p>
                  <p className="truncate text-sm text-muted">{person.email}</p>
                </div>
                <StatusChip status={person.status} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="border-t border-rule py-10">
        <h2 className="text-xl font-semibold tracking-tight">
          Invite someone by email
        </h2>
        <p className="mt-1 max-w-prose text-muted">
          New here? We will email them a secure link to create their account.
        </p>
        <form onSubmit={invite} className="mt-6 flex max-w-lg gap-3">
          <input
            id="invite-email-input"
            type="email"
            required
            aria-label="Email to invite"
            placeholder="friend@example.com"
            className={inputClass}
            value={inviteEmail}
            onChange={(event) => setInviteEmail(event.target.value)}
          />
          <button
            type="submit"
            disabled={inviteStatus === 'loading'}
            className="shrink-0 rounded-full bg-ink px-5 py-3 font-semibold text-paper transition hover:bg-settled disabled:cursor-wait disabled:opacity-60"
          >
            {inviteStatus === 'loading' ? 'Sending…' : 'Send invite'}
          </button>
        </form>

        {inviteStatus === 'success' && (
          <p
            role="status"
            className="mt-5 max-w-lg rounded-2xl bg-settled/10 px-4 py-3 text-sm font-medium text-settled ring-1 ring-settled/20"
          >
            {inviteMessage}
          </p>
        )}
        {inviteStatus === 'error' && (
          <p
            role="alert"
            className="mt-5 max-w-lg rounded-2xl bg-debt/10 px-4 py-3 text-sm font-medium text-debt ring-1 ring-debt/20"
          >
            {inviteMessage}
          </p>
        )}
      </section>
    </main>
  );
}
