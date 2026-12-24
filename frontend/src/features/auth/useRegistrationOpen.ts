import { useQuery } from '@tanstack/react-query';

import { apiRequest } from '../../shared/api/client';
import type { RegistrationRead } from './types';

/**
 * Tell whether a visitor may create an account.
 *
 * The answer is true until the backend says otherwise, also while the request runs and when it
 * fails, so the links do not appear late on a normal server. The backend refuses a registration
 * that it does not allow, so this value only decides what the pages offer.
 *
 * A logged-in user has no use for the answer, so a caller can turn the request off.
 */
export function useRegistrationOpen(enabled = true): boolean {
  const { data } = useQuery({
    queryKey: ['registration'],
    queryFn: () => apiRequest<RegistrationRead>('/auth/registration'),
    enabled,
  });

  return data?.open !== false;
}
