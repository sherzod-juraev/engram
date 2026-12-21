import { useQuery } from '@tanstack/react-query';

import { apiRequest } from '../../shared/api/client';
import { useAuth } from './AuthContext';
import type { UserRead } from './types';

/**
 * Ask the backend who the logged-in user is.
 *
 * Every component that calls this hook uses the same query key, so they share one request and
 * one answer. Without a token the query does not run.
 */
export function useCurrentUser() {
  const { token } = useAuth();

  return useQuery({
    queryKey: ['currentUser'],
    queryFn: () => apiRequest<UserRead>('/users/me', { token: token ?? undefined }),
    enabled: token !== null,
  });
}
