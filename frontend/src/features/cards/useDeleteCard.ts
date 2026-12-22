import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '../../shared/api/errors';
import { useAuth } from '../auth/AuthContext';
import { invalidateDeckSummaries } from '../decks/deckCache';
import { deleteCard } from './api';
import { invalidateCards } from './cardCache';

/**
 * Delete a card of a deck, and then mark the pages of the cards of this deck and the pages of the
 * decks, which count the cards, as out of date.
 *
 * A 404 answer means that the card is already gone. The user wanted it to be gone, so this counts
 * as a success.
 */
export function useDeleteCard(deckId: string) {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      try {
        await deleteCard(id, token ?? undefined);
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) {
          throw error;
        }
      }
    },
    onSuccess: () =>
      Promise.all([invalidateCards(queryClient, deckId), invalidateDeckSummaries(queryClient)]),
  });
}
