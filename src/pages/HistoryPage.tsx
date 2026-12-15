import { apiClient } from '../api/client.ts';
import type { ActivityFeed } from '../api/contracts.ts';
import { ActivityList } from './group/ActivityList.tsx';

export function HistoryPage() {
  return (
    <main>
      <section className="py-10">
        <h1 className="text-2xl font-semibold tracking-tight">History</h1>
        <p className="mt-1 max-w-prose text-muted">
          Everything you have taken part in, even groups you have left.
        </p>
        <div className="mt-6 max-w-2xl">
          <ActivityList
            fetchPage={(page) =>
              apiClient.get<ActivityFeed>('/activity', {
                page: String(page),
                limit: '20',
              })
            }
          />
        </div>
      </section>
    </main>
  );
}
