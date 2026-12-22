import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '../../shared/api/errors';
import { useAuth } from '../auth/AuthContext';
import { invalidateDeckSummaries } from '../decks/deckCache';
import { createCard } from './api';
import { invalidateCards } from './cardCache';
import type { CardCreate } from './types';

/**
 * Create a card in a deck, and then mark what the new card made wrong as out of date: the pages
 * of the cards of this deck, and the pages of the decks, which count the cards and the due cards.
 *
 * A 404 answer means that the deck is gone (for example deleted in another tab). The cards are
 * then read again, so that the page can say that the deck was not found.
 */
export function useCreateCard(deckId: string) {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (card: CardCreate) => createCard(deckId, card, token ?? undefined),
    onSuccess: () =>
      Promise.all([invalidateCards(queryClient, deckId), invalidateDeckSummaries(queryClient)]),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 404) {
        return Promise.all([
          invalidateCards(queryClient, deckId),
          invalidateDeckSummaries(queryClient),
        ]);
      }
      return undefined;
    },
  });
}
