import { apiRequest } from '../../shared/api/client';
import type { Page } from '../../shared/api/types';
import type { Card, CardCreate } from './types';

/**
 * The number of cards in one page. The cards are shown one below the other, and both sides of a
 * card can be long, so a page of 10 stays short enough to scan. The backend allows 1 to 50.
 */
export const PAGE_SIZE = 10;

/** Read one page of the cards of a deck, newest first. The answer 404 means an unknown deck. */
export function fetchCards(
  deckId: string,
  page: number,
  token: string | undefined,
): Promise<Page<Card>> {
  return apiRequest<Page<Card>>(
    `/decks/${deckId}/cards?page=${String(page)}&page_size=${String(PAGE_SIZE)}`,
    { token },
  );
}

/** Create a card in a deck. The answer 404 means that the deck does not exist (any more). */
export function createCard(
  deckId: string,
  card: CardCreate,
  token: string | undefined,
): Promise<Card> {
  return apiRequest<Card>(`/decks/${deckId}/cards`, { json: card, token });
}
