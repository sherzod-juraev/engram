import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { fetchCard } from './api';

/** Read one card by its id. */
export function useCard(cardId: string) {
  const { token } = useAuth();

  return useQuery({
    queryKey: ['card', cardId],
    queryFn: () => fetchCard(cardId, token ?? undefined),
    enabled: token !== null && cardId !== '',
  });
}
