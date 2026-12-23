import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { DECK_SUMMARIES_KEY } from '../decks/deckCache';
import { fetchDueTotals } from './api';

/**
 * Read the number of due cards over all the decks. The header and the reviews page both ask, and
 * they share one request. The key starts like the key of the decks, so the same changes refresh it.
 */
export function useDueTotals() {
  const { token } = useAuth();

  return useQuery({
    queryKey: [DECK_SUMMARIES_KEY, 'totals'],
    queryFn: () => fetchDueTotals(token ?? undefined),
    enabled: token !== null,
  });
}
