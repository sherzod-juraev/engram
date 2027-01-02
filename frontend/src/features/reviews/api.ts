import { apiRequest } from '../../shared/api/client';
import type { Page } from '../../shared/api/types';
import type { Card } from '../cards/types';
import { PAGE_SIZE } from '../decks/api';
import type { DeckSummary } from '../decks/types';
import type { DueTotals, Explanation, Grade, Review } from './types';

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

/** The number of reviews in one page of the history of a card. */
export const HISTORY_PAGE_SIZE = 20;

/** Read one page of the reviews of a card, newest first. The answer 404 means an unknown card. */
export function fetchReviews(
  cardId: string,
  page: number,
  token: string | undefined,
): Promise<Page<Review>> {
  return apiRequest<Page<Review>>(
    `/cards/${cardId}/reviews?page=${String(page)}&page_size=${String(HISTORY_PAGE_SIZE)}`,
    { token },
  );
}

/** Read why a card is due at its due date. The answer 404 means an unknown card. */
export function fetchExplanation(cardId: string, token: string | undefined): Promise<Explanation> {
  return apiRequest<Explanation>(`/cards/${cardId}/explanation`, { token });
}

/** Read one page of the decks that have a due card, newest first. */
export function fetchDueDecks(page: number, token: string | undefined): Promise<Page<DeckSummary>> {
  return apiRequest<Page<DeckSummary>>(
    `/summary/decks?due_only=true&page=${String(page)}&page_size=${String(PAGE_SIZE)}`,
    { token },
  );
}

/** Count the due cards of the logged-in user over all the decks. */
export function fetchDueTotals(token: string | undefined): Promise<DueTotals> {
  return apiRequest<DueTotals>('/summary/due', { token });
}
