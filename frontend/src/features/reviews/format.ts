import type { Grade } from './types';

/** The label and the color of each grade, as on the buttons of the review. */
export const GRADE_BADGES: Record<Grade, { label: string; color: string }> = {
  again: { label: 'Again', color: 'danger' },
  hard: { label: 'Hard', color: 'warning' },
  good: { label: 'Good', color: 'primary' },
  easy: { label: 'Easy', color: 'success' },
};

/** "1 day" and "6 days". */
export function days(number: number): string {
  return `${String(number)} ${number === 1 ? 'day' : 'days'}`;
}

/** A moment of the backend in the language and the time zone of the browser. */
export function formatMoment(moment: string): string {
  return new Date(moment).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}
