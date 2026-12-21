import { useMutation, useQueryClient } from '@tanstack/react-query';

import { useAuth } from '../auth/AuthContext';
import { createDeck } from './api';
import type { DeckCreate } from './types';

/**
 * Create a deck, and then mark every cached page of the decks as out of date.
 *
 * The cache is a copy of what the server said. A new deck changes the server, so the copy is
 * wrong now: the new deck is missing, and the order and the pages have moved. Asking the server
 * again is safer than editing the copy by hand, because the server also counts the cards.
 * The page that is on the screen is read again at once, and the other pages are read again when
 * the user opens them. Returning the promise keeps the mutation pending until that is done.
 */
export function useCreateDeck() {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (deck: DeckCreate) => createDeck(deck, token ?? undefined),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['deckSummaries'] }),
  });
}
