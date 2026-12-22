import { useQuery } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { fetchDueCards } from './api';

/** The first part of the query key of the due cards. The deck follows it. */
export const DUE_CARDS_KEY = 'dueCards';

/**
 * Read the due cards of a deck.
 *
 * Which cards are due changes with time and with every grade, so the list is not kept after the
 * page is left (`gcTime: 0`). A new visit never shows a card that was graded before.
 */
export function useDueCards(deckId: string) {
  const { token } = useAuth();

  return useQuery({
    queryKey: [DUE_CARDS_KEY, deckId],
    queryFn: () => fetchDueCards(deckId, token ?? undefined),
    gcTime: 0,
    enabled: token !== null && deckId !== '',
  });
}
