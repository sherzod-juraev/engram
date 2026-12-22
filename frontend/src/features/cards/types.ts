/** The body of POST /decks/{deck_id}/cards. */
export interface CardCreate {
  front: string;
  back: string;
}

/** The body of PATCH /cards/{card_id}. */
export type CardUpdate = CardCreate;

/** One card, as GET /decks/{deck_id}/cards gives it. */
export interface Card {
  id: string;
  deck_id: string;
  /** The question side. */
  front: string;
  /** The answer side. */
  back: string;
  /** The moment of the creation, in ISO 8601 and in UTC. */
  created_at: string;
  /** The moment when the card must be reviewed, in ISO 8601 and in UTC. */
  due: string;
  /** How easy the card is. A larger value makes the intervals grow faster. */
  ease_factor: number;
  /** The number of whole days between the last review and the due date. */
  interval_days: number;
  /** The number of successful reviews in a row. */
  repetitions: number;
}
