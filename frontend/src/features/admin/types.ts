/** The orders of the list, as GET /admin/users names them. */
export type UserSort = 'newest' | 'oldest' | 'name_asc' | 'name_desc';

/** An account as the endpoints under /admin/users give it. */
export interface AdminUser {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  created_at: string;
  is_admin: boolean;
  /** The moment of the block, or null for an account that is not blocked. */
  blocked_at: string | null;
  block_reason: string | null;
}

/** What POST /admin/users receives. An empty name means no name. */
export interface AccountCreate {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
}

/** The totals of the server as GET /admin/stats gives them. */
export interface AdminStats {
  accounts: { total: number; blocked: number; new_7_days: number; new_30_days: number };
  decks: number;
  cards: number;
  reviews: { total: number; last_7_days: number };
  active_accounts_7_days: number;
  reviews_per_day: DayCount[];
}

/** The reviews of one day. The date is a day in UTC, written as YYYY-MM-DD. */
export interface DayCount {
  date: string;
  count: number;
}
