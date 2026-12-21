import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { fetchDeck } from './api';

/** Read one deck of the logged-in user, for example to show its title above its cards. */
export function useDeck(deckId: string) {
  const { token } = useAuth();

  return useQuery({
    queryKey: ['deck', deckId],
    queryFn: () => fetchDeck(deckId, token ?? undefined),
    enabled: token !== null && deckId !== '',
  });
}
