import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { fetchStats } from './api';
import { ADMIN_USERS_KEY } from './useUsers';

/**
 * Read the totals of the server.
 *
 * The key starts with the key of the accounts, so everything that marks the accounts as out of
 * date (create, block, unblock, delete) marks the totals too.
 */
export function useStats() {
  const { token } = useAuth();

  return useQuery({
    queryKey: [ADMIN_USERS_KEY, 'stats'],
    queryFn: () => fetchStats(token ?? undefined),
    enabled: token !== null,
  });
}
