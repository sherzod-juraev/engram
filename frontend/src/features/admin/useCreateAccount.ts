import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { createAccount } from './api';
import type { AccountCreate } from './types';
import { ADMIN_USERS_KEY } from './useUsers';

/** Create an account, and then mark every cached page of the accounts as out of date. */
export function useCreateAccount() {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (account: AccountCreate) => createAccount(account, token ?? undefined),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: [ADMIN_USERS_KEY] }),
  });
}
