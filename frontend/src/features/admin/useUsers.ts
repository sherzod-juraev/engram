import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { fetchUsers, type UserQuery } from './api';

export const ADMIN_USERS_KEY = 'adminUsers';

/**
 * Read one page of the accounts. The previous page stays on the screen while the next one loads,
 * so the table does not flash empty while the user types a search.
 */
export function useUsers(query: UserQuery) {
  const { token } = useAuth();

  return useQuery({
    queryKey: [ADMIN_USERS_KEY, query],
    queryFn: () => fetchUsers(query, token ?? undefined),
    placeholderData: keepPreviousData,
    enabled: token !== null,
  });
}
