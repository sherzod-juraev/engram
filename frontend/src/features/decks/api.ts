import { apiRequest } from '../../shared/api/client';
import type { Page } from '../../shared/api/types';
import type { DeckCreate, DeckRead, DeckSummary, DeckUpdate } from './types';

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

/**
 * Change the title and the description of a deck. The answer 409 means that the title is already
 * used, and the answer 404 means that the deck does not exist (any more) for this user.
 */
export function updateDeck(
  id: string,
  changes: DeckUpdate,
  token: string | undefined,
): Promise<DeckRead> {
  return apiRequest<DeckRead>(`/decks/${id}`, { method: 'PATCH', json: changes, token });
}

/** Delete a deck with all its cards. The backend answers 204 without a body. */
export async function deleteDeck(id: string, token: string | undefined): Promise<void> {
  await apiRequest<undefined>(`/decks/${id}`, { method: 'DELETE', token });
}

/** Read one deck. The answer 404 means that the user has no deck with this id. */
export function fetchDeck(id: string, token: string | undefined): Promise<DeckRead> {
  return apiRequest<DeckRead>(`/decks/${id}`, { token });
}
