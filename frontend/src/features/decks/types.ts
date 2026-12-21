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

/** A deck as POST /decks gives it back, without the numbers of the summary. */
export interface DeckRead {
  id: string;
  title: string;
  description: string;
  created_at: string;
}

/** What a form sends to create a deck. */
export interface DeckCreate {
  /** One to 100 characters after the spaces at both ends are removed. */
  title: string;
  /** Up to 1000 characters. An empty text means no description. */
  description: string;
}

/** What the edit form sends to change a deck. Both fields are always sent. */
export interface DeckUpdate {
  /** One to 100 characters after the spaces at both ends are removed. */
  title: string;
  /** Up to 1000 characters. An empty text means no description. */
  description: string;
}
