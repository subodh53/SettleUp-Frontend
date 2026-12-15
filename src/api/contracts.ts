export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  status: 'INVITED' | 'ACTIVE' | 'DISABLED';
  emailVerifiedAt: string | null;
}

export interface UserSearchResult {
  id: string;
  name: string | null;
  email: string;
  status: 'INVITED' | 'ACTIVE' | 'DISABLED';
}

export interface InvitationCreated {
  id: string;
  email: string;
  status: string;
  groupId: string | null;
}

export type GroupType = 'DIRECT' | 'GROUP';

export interface GroupSummary {
  id: string;
  type: GroupType;
  name: string;
  archivedAt: string | null;
  memberCount: number;
}

export interface GroupMemberView {
  userId: string;
  name: string | null;
  email: string;
  status: 'INVITED' | 'ACTIVE' | 'DISABLED';
  joinedAt: string;
  leftAt: string | null;
}

export interface GroupDetail {
  id: string;
  type: GroupType;
  name: string;
  archivedAt: string | null;
  createdAt: string;
  members: GroupMemberView[];
}

export interface Category {
  id: string;
  key: string;
  name: string;
}

export interface ExpenseSplitView {
  userId: string;
  position: number;
  amountCents: number;
}

export interface ExpenseView {
  id: string;
  groupId: string;
  description: string;
  amountCents: number;
  splitType: 'EQUAL' | 'EXACT';
  categoryId: string;
  paidByUserId: string;
  spentAt: string;
  lockedAt: string | null;
  version: number;
  createdByUserId: string;
  splits: ExpenseSplitView[];
}

export interface BalanceView {
  userId: string;
  name: string | null;
  email: string;
  netCents: number;
}

export interface Transfer {
  fromUserId: string;
  toUserId: string;
  amountCents: number;
}

export interface SettlementPreview {
  transfers: Transfer[];
}

export interface SettlementResult {
  requestId: string;
  groupId: string;
  batchId: string;
  transfers: Transfer[];
  lockedCount: number;
}

export interface ActivityItem {
  id: string;
  actorUserId: string;
  actorName: string | null;
  actorEmail: string;
  action: string;
  groupId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface ActivityFeed {
  items: ActivityItem[];
  page: number;
  limit: number;
  total: number;
}

export interface AnalyticsBucket {
  key: string;
  label: string;
  amountCents: number;
}

export interface AnalyticsResponse {
  totalCents: number;
  buckets: AnalyticsBucket[];
}
