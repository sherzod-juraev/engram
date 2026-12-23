import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { DECK_SUMMARIES_KEY } from '../decks/deckCache';
import { fetchDueDecks } from './api';

/**
 * Read one page of the decks that have a due card.
 *
 * The key starts like the key of the pages of the decks. Every change that already marks those
 * pages as out of date (a review, a new card, a delete) then marks this list too.
 */
export function useDueDecks(page: number) {
  const { token } = useAuth();

  return useQuery({
    queryKey: [DECK_SUMMARIES_KEY, 'due', page],
    queryFn: () => fetchDueDecks(page, token ?? undefined),
    placeholderData: keepPreviousData,
    enabled: token !== null,
  });
}
