import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '../../shared/api/errors';
import { useAuth } from '../auth/AuthContext';
import { invalidateDeckSummaries } from '../decks/deckCache';
import { updateCard } from './api';
import { invalidateCards } from './cardCache';
import type { CardUpdate } from './types';

/**
 * Change a card of a deck, and then mark the pages of the cards of this deck as out of date. A new
 * text changes no number of the decks, so their pages stay.
 *
 * A 404 answer means that the card is gone (for example deleted in another tab). Then the list and
 * the numbers on the screen are wrong too, so both are read again.
 */
export function useUpdateCard(deckId: string) {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, changes }: { id: string; changes: CardUpdate }) =>
      updateCard(id, changes, token ?? undefined),
    onSuccess: () => invalidateCards(queryClient, deckId),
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
