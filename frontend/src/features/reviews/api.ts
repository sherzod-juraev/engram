import { apiRequest } from '../../shared/api/client';
import type { Card } from '../cards/types';
import type { Grade } from './types';

/**
 * Read the next due cards of a deck, the most overdue first. The backend gives at most 10 of them
 * without a limit, which is enough, because the page shows one card and reads the list again after
 * each grade. The answer 404 means an unknown deck.
 */
export function fetchDueCards(deckId: string, token: string | undefined): Promise<Card[]> {
  return apiRequest<Card[]>(`/decks/${deckId}/cards/due`, { token });
}

/** Grade a card. The backend computes the next due date and gives the card with its new state. */
export function reviewCard(cardId: string, grade: Grade, token: string | undefined): Promise<Card> {
  return apiRequest<Card>(`/cards/${cardId}/reviews`, { json: { grade }, token });
}
