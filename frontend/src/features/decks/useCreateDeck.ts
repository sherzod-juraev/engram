import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { createDeck } from './api';
import { invalidateDeckSummaries } from './deckCache';
import type { DeckCreate } from './types';

/**
 * Create a deck, and then mark every cached page of the decks as out of date.
 *
 * A new deck changes the server, so the cached pages are wrong now: the new deck is missing, and
 * the order and the pages have moved. Returning the promise keeps the mutation pending until the
 * page on the screen is read again.
 */
export function useCreateDeck() {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (deck: DeckCreate) => createDeck(deck, token ?? undefined),
    onSuccess: () => invalidateDeckSummaries(queryClient),
  });
}
