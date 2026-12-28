export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  status: 'INVITED' | 'ACTIVE' | 'DISABLED';
  defaultCurrency: string;
  emailVerifiedAt: string | null;
}

export interface RegisterRequest {
  email: string;
  password: string;
  name: string;
  defaultCurrency?: string;
}

export interface AcceptInviteRequest {
  token: string;
  name: string;
  password: string;
  defaultCurrency?: string;
}

export interface UpdateProfileRequest {
  name?: string;
  defaultCurrency?: string;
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
  currency: string;
  archivedAt: string | null;
  memberCount: number;
  directOtherUserId: string | null;
}

export interface CreateGroupRequest {
  name?: string;
  otherUserId?: string;
  currency?: string;
}

export interface PatchGroupRequest {
  name?: string;
  currency?: string;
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
  currency: string;
  hasExpenses: boolean;
  directOtherUserId: string | null;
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
  percentageBps: number | null;
}

export interface ExpenseView {
  id: string;
  groupId: string;
  description: string;
  amountCents: number;
  splitType: 'EQUAL' | 'EXACT' | 'PERCENT';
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
