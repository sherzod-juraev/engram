import { useMutation, useQueryClient, type QueryClient } from '@tanstack/react-query';

import { ApiError } from '../../shared/api/errors';
import { useAuth } from '../auth/AuthContext';
import { invalidateCards } from '../cards/cardCache';
import { invalidateDeckSummaries } from '../decks/deckCache';
import { reviewCard } from './api';
import type { Grade } from './types';
import { DUE_CARDS_KEY } from './useDueCards';

/**
 * A review moves the due date of a card. That changes the list of the due cards, the cards of the
 * deck and the number of due cards of the deck, so all three are marked as out of date.
 */
function invalidateAfterReview(queryClient: QueryClient, deckId: string) {
  return Promise.all([
    queryClient.invalidateQueries({ queryKey: [DUE_CARDS_KEY, deckId] }),
    invalidateCards(queryClient, deckId),
    invalidateDeckSummaries(queryClient),
  ]);
}

/**
 * Grade a card of a deck. The mutation stays pending until the due cards are read again, so the
 * same card cannot be graded twice. A 404 answer means that the card is gone, and a 409 answer
 * means that it is not due any more, for example because it was graded in another window. The list
 * is read again in both cases.
 */
export function useReviewCard(deckId: string) {
  const { token } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ cardId, grade }: { cardId: string; grade: Grade }) =>
      reviewCard(cardId, grade, token ?? undefined),
    onSuccess: () => invalidateAfterReview(queryClient, deckId),
    onError: (error) => {
      if (error instanceof ApiError && (error.status === 404 || error.status === 409)) {
        return invalidateAfterReview(queryClient, deckId);
      }
      return undefined;
    },
  });
}
