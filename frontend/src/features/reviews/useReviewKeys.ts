import { useEffect } from 'react';

interface ReviewKeys {
  isAnswerShown: boolean;
  onShowAnswer: () => void;
  /** The position of the grade, from 0 for the key 1. */
  onGrade: (index: number) => void;
}

/** The elements that Space already presses, and the fields in which a key is typed text. */
const OWN_KEYS = 'button, a, input, textarea, select';
const TYPING_FIELDS = 'input, textarea, select';

function isInside(target: EventTarget | null, selector: string): boolean {
  return target instanceof Element && target.closest(selector) !== null;
}

/**
 * The keyboard of the review page.
 *
 * The listener is on the window, because after a click or a new card no element of the review has
 * the focus. It stays out of the way of the browser: a shortcut with Ctrl, Alt or Meta, a key that
 * is held down, a key in a text field, and Space on a focused button or link are all left alone.
 */
export function useReviewKeys({ isAnswerShown, onShowAnswer, onGrade }: ReviewKeys): void {
  useEffect(() => {
    function handleKey(event: KeyboardEvent) {
      if (event.defaultPrevented || event.ctrlKey || event.altKey || event.metaKey) {
        return;
      }
      if (!isAnswerShown && event.key === ' ' && !isInside(event.target, OWN_KEYS)) {
        // Without this the page would also scroll.
        event.preventDefault();
        if (!event.repeat) {
          onShowAnswer();
        }
        return;
      }
      if (isAnswerShown && !event.repeat && !isInside(event.target, TYPING_FIELDS)) {
        if (['1', '2', '3', '4'].includes(event.key)) {
          onGrade(Number(event.key) - 1);
        }
      }
    }

    window.addEventListener('keydown', handleKey);
    return () => {
      window.removeEventListener('keydown', handleKey);
    };
  });
}
