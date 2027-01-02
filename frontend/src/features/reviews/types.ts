/** How well the user remembered a card, as POST /cards/{card_id}/reviews takes it. */
export type Grade = 'again' | 'hard' | 'good' | 'easy';

/** One review of a card, as GET /cards/{card_id}/reviews gives it: the state before and after. */
export interface Review {
  id: string;
  grade: Grade;
  reviewed_at: string;
  ease_factor_before: number;
  ease_factor_after: number;
  interval_days_before: number;
  interval_days_after: number;
  repetitions_before: number;
  repetitions_after: number;
  due_before: string;
  due_after: string;
}

/** The due cards over all the decks, as GET /summary/due gives them. */
export interface DueTotals {
  due_count: number;
  /** The number of decks that have at least one due card. */
  deck_count: number;
}
