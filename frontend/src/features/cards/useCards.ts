import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { fetchCards } from './api';

/** The first part of the query key of every page of the cards. The deck and the page follow it. */
export const CARDS_KEY = 'cards';

/**
 * Read one page of the cards of a deck.
 *
 * The deck and the page are both part of the query key, so the cards of two decks never share a
 * place in the cache, and a page that was seen before shows at once. While a new page loads, the
 * previous page stays on the screen (`keepPreviousData`).
 */
export function useCards(deckId: string, page: number) {
  const { token } = useAuth();

  return useQuery({
    queryKey: [CARDS_KEY, deckId, page],
    queryFn: () => fetchCards(deckId, page, token ?? undefined),
    placeholderData: keepPreviousData,
    enabled: token !== null && deckId !== '',
  });
}
