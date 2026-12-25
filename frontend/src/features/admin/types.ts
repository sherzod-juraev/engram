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
