export interface UserProfile {
  id: string;
  email: string;
  name: string | null;
  status: 'INVITED' | 'ACTIVE' | 'DISABLED';
  emailVerifiedAt: string | null;
}
