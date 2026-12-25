import { apiRequest } from '../../shared/api/client';
import type { Page } from '../../shared/api/types';
import type { AccountCreate, AdminStats, AdminUser, UserSort } from './types';

/** The number of accounts in one page. The backend allows 1 to 50. */
export const PAGE_SIZE = 20;

/** The longest search text that the backend accepts. */
export const MAX_SEARCH_LENGTH = 254;

export interface UserQuery {
  page: number;
  search: string;
  sort: UserSort;
}

/** Read one page of the accounts. The answer 403 means that the user is not an admin. */
export function fetchUsers(
  { page, search, sort }: UserQuery,
  token: string | undefined,
): Promise<Page<AdminUser>> {
  const query = new URLSearchParams({
    page: String(page),
    page_size: String(PAGE_SIZE),
    sort,
  });
  // The text goes into the query string, so it must be encoded. URLSearchParams does that.
  if (search !== '') query.set('search', search);
  return apiRequest<Page<AdminUser>>(`/admin/users?${query.toString()}`, { token });
}

/** Create an account. The answer 409 means that the email is already registered. */
export function createAccount(
  account: AccountCreate,
  token: string | undefined,
): Promise<AdminUser> {
  return apiRequest<AdminUser>('/admin/users', { json: account, token });
}

/** Delete an account with all its data. The backend answers 204 without a body. */
export async function deleteAccount(id: string, token: string | undefined): Promise<void> {
  await apiRequest<undefined>(`/admin/users/${id}`, { method: 'DELETE', token });
}

/** The longest reason of a block that the backend accepts. */
export const MAX_REASON_LENGTH = 500;

/** Block an account and end its sessions. The answer 409 means that it is an admin. */
export function blockAccount(
  id: string,
  reason: string,
  token: string | undefined,
): Promise<AdminUser> {
  return apiRequest<AdminUser>(`/admin/users/${id}/block`, {
    method: 'PUT',
    json: { reason },
    token,
  });
}

/** Remove the block of an account. */
export function unblockAccount(id: string, token: string | undefined): Promise<AdminUser> {
  return apiRequest<AdminUser>(`/admin/users/${id}/block`, { method: 'DELETE', token });
}

/** Read the totals of the server. */
export function fetchStats(token: string | undefined): Promise<AdminStats> {
  return apiRequest<AdminStats>('/admin/stats', { token });
}
