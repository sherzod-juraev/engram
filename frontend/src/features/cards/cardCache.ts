import type { QueryClient } from '@tanstack/react-query';

/** The first part of the query key of every page of the cards. The deck and the page follow it. */
export const CARDS_KEY = 'cards';

/**
 * Mark every cached page of the cards of one deck as out of date. The page on the screen is read
 * again at once. The cards of other decks did not change, so they stay as they are.
 */
export function invalidateCards(queryClient: QueryClient, deckId: string): Promise<void> {
  return queryClient.invalidateQueries({ queryKey: [CARDS_KEY, deckId] });
}
