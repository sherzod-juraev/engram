import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '../../shared/api/errors';
import { useAuth } from '../auth/AuthContext';
import { deleteDeck } from './api';
import { invalidateDeckSummaries } from './deckCache';

/**
 * Delete a deck, and then mark every cached page of the decks as out of date.
 *
 * A 404 answer means that the deck is already gone, for example deleted in another tab. The user
 * wanted the deck to be gone, so this counts as a success. If the deleted deck was the only one on
 * the last page, the page is empty after the new read, and the list opens the new last page.
 */
export function useDeleteDeck() {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: string) => {
      try {
        await deleteDeck(id, token ?? undefined);
      } catch (error) {
        if (!(error instanceof ApiError && error.status === 404)) {
          throw error;
        }
      }
    },
    onSuccess: () => invalidateDeckSummaries(queryClient),
  });
}
