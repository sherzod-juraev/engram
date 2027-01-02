import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { fetchExplanation } from './api';

/** Read why a card is due. A new visit of the page reads it again, like the history. */
export function useExplanation(cardId: string) {
  const { token } = useAuth();

  return useQuery({
    queryKey: ['cardExplanation', cardId],
    queryFn: () => fetchExplanation(cardId, token ?? undefined),
    enabled: token !== null && cardId !== '',
  });
}
