import { useMutation, useQueryClient } from '@tanstack/react-query';

import { ApiError } from '../../shared/api/errors';
import { useAuth } from '../auth/AuthContext';
import { updateDeck } from './api';
import { invalidateDeckSummaries } from './deckCache';
import type { DeckUpdate } from './types';

/** The id of the deck and the new values of its fields. */
interface UpdateVariables {
  id: string;
  changes: DeckUpdate;
}

/**
 * Change a deck, and then mark every cached page of the decks as out of date.
 *
 * A 404 answer means that the deck is gone (for example deleted in another tab). The change
 * failed, but the list on the screen is wrong too, so it is read again in that case as well.
 */
export function useUpdateDeck() {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, changes }: UpdateVariables) => updateDeck(id, changes, token ?? undefined),
    onSuccess: () => invalidateDeckSummaries(queryClient),
    onError: (error) => {
      if (error instanceof ApiError && error.status === 404) {
        return invalidateDeckSummaries(queryClient);
      }
      return undefined;
    },
  });
}
