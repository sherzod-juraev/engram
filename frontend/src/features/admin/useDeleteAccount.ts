import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '../../shared/api/errors';
import { useAuth } from '../auth/AuthContext';
import { deleteAccount } from './api';
import { ADMIN_USERS_KEY } from './useUsers';

/**
 * Delete an account, and then mark every cached page of the accounts as out of date.
 *
 * A 404 answer means that the account is already gone, which is what the admin wanted.
 */
export function useDeleteAccount() {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      try {
        await deleteAccount(id, token ?? undefined);
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [ADMIN_USERS_KEY] }),
  });
}
