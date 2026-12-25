import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '../../shared/api/errors';
import { useAuth } from '../auth/AuthContext';
import { unblockAccount } from './api';
import { ADMIN_USERS_KEY } from './useUsers';

/**
 * Remove the block of an account, and then mark every cached page of the accounts as out of date.
 *
 * A 404 answer means that the account is gone, so the list is read again in that case too.
 */
export function useUnblockAccount() {
  const { token } = useAuth();
  const queryClient = useQueryClient();
  const refresh = () => queryClient.invalidateQueries({ queryKey: [ADMIN_USERS_KEY] });

  return useMutation({
    mutationFn: (id: string) => unblockAccount(id, token ?? undefined),
    onSuccess: refresh,
    onError: (error) => {
      if (error instanceof ApiError && error.status === 404) return refresh();
      return undefined;
    },
  });
}
