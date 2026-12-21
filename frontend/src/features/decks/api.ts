import { apiRequest } from '../../shared/api/client';
import type { Page } from '../../shared/api/types';
import type { DeckCreate, DeckRead, DeckSummary } from './types';

/**
 * The number of decks in one page. It is 12 because a grid of 1, 2 or 3 columns then fills
 * every row. The backend allows 1 to 50.
 */
export const PAGE_SIZE = 12;

/** Read one page of the decks of the logged-in user, newest first. */
export function fetchDeckSummaries(
  page: number,
  token: string | undefined,
): Promise<Page<DeckSummary>> {
  return apiRequest<Page<DeckSummary>>(
    `/summary/decks?page=${String(page)}&page_size=${String(PAGE_SIZE)}`,
    { token },
  );
}

/** Create a deck for the logged-in user. The answer 409 means that the title is already used. */
export function createDeck(deck: DeckCreate, token: string | undefined): Promise<DeckRead> {
  return apiRequest<DeckRead>('/decks', { json: deck, token });
}
