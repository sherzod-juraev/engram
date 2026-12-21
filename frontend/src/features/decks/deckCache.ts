import type { QueryClient } from '@tanstack/react-query';

/** The first part of the query key of every page of the decks. The page number follows it. */
export const DECK_SUMMARIES_KEY = 'deckSummaries';

/**
 * Mark every cached page of the decks as out of date.
 *
 * The cache is a copy of what the server said. A change of a deck makes the copy wrong: a title
 * may be old, a deck may be missing or gone, and the order and the pages may have moved. Asking
 * the server again is safer than editing the copy by hand, because the server also counts the
 * cards. The page that is on the screen is read again at once, and the other pages are read again
 * when the user opens them. The returned promise ends when the page on the screen is read, so a
 * mutation that returns it stays pending until the list is up to date.
 */
export function invalidateDeckSummaries(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: [DECK_SUMMARIES_KEY] });
}
