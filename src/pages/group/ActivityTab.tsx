import { apiClient } from '../../api/client.ts';
import type { ActivityFeed } from '../../api/contracts.ts';
import { ActivityList } from './ActivityList.tsx';

export function ActivityTab({ groupId }: { groupId: string }) {
  return (
    <ActivityList
      fetchPage={(page) =>
        apiClient.getById<ActivityFeed>('/groups/{id}/activity', groupId, {
          page: String(page),
          limit: '20',
        })
      }
    />
  );
}
