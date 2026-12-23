/** How well the user remembered a card, as POST /cards/{card_id}/reviews takes it. */
export type Grade = 'again' | 'hard' | 'good' | 'easy';

/** The due cards over all the decks, as GET /summary/due gives them. */
export interface DueTotals {
  due_count: number;
  /** The number of decks that have at least one due card. */
  deck_count: number;
}
