/**
 * An estimate of how likely a card is still remembered. It is an assumption and not a model that
 * was learned from data: on the due date the chance is 90 percent, and it falls by the same factor
 * in every further interval. SM-2 itself says nothing about memory.
 */

/** The assumed chance to recall a card on its due date. */
export const RECALL_AT_DUE = 0.9;

const MILLISECONDS_PER_DAY = 24 * 60 * 60 * 1000;

/** The estimated chance, from 0 to 1, some days after a review that set this interval. */
export function estimateRecall(elapsedDays: number, intervalDays: number): number {
  return RECALL_AT_DUE ** (elapsedDays / intervalDays);
}

/** The days, not rounded, from a moment of the backend until now, and never below zero. */
export function daysSince(moment: string): number {
  return Math.max(0, (Date.now() - new Date(moment).getTime()) / MILLISECONDS_PER_DAY);
}
