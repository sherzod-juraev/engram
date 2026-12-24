/** The orders of the list, as GET /admin/users names them. */
export type UserSort = 'newest' | 'oldest' | 'name_asc' | 'name_desc';

/** An account as GET and POST /admin/users give it. */
export interface AdminUser {
  id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
  created_at: string;
  is_admin: boolean;
}

/** What POST /admin/users receives. An empty name means no name. */
export interface AccountCreate {
  email: string;
  password: string;
  first_name: string;
  last_name: string;
}
