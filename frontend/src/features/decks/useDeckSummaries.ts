import { keepPreviousData, useQuery } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { fetchDeckSummaries } from './api';
import { DECK_SUMMARIES_KEY } from './deckCache';

/**
 * Read one page of the decks of the logged-in user.
 *
 * The page number is part of the query key, so every page has its own place in the cache and a
 * page that was seen before shows at once. While a new page loads, the previous page stays on the
 * screen (`keepPreviousData`), so the list does not flash empty between two pages.
 */
export function useDeckSummaries(page: number) {
  const { token } = useAuth();

  return useQuery({
    queryKey: [DECK_SUMMARIES_KEY, page],
    queryFn: () => fetchDeckSummaries(page, token ?? undefined),
    placeholderData: keepPreviousData,
    enabled: token !== null,
  });
}
