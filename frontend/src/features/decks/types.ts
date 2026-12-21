/** One deck with its numbers, as GET /summary/decks gives it. */
export interface DeckSummary {
  id: string;
  title: string;
  /** Never null. An empty text means that the deck has no description. */
  description: string;
  /** The moment of the creation, in ISO 8601 and in UTC. */
  created_at: string;
  /** The number of cards in the deck. */
  card_count: number;
  /** The number of cards that are due at the moment of the request. */
  due_count: number;
}
