# Review

The folder `src/features/reviews/` holds the review page, `/reviews/:deckId`, and the reviews
page, `/reviews`, which lists the decks with due cards. The button
Review of a deck with due cards and the button "Review due cards" of the page of the cards lead to
it.

| File | Holds |
|:-----|:------|
| `types.ts` | `Grade`: `again`, `hard`, `good` or `easy`. |
| `api.ts` | `fetchDueCards`, which reads `GET /decks/{deck_id}/cards/due`, and `reviewCard`, which sends the grade to `POST /cards/{card_id}/reviews`. |
| `useDueCards.ts` | The query of the due cards. The list is not kept after the page is left. |
| `useReviewCard.ts` | The mutation of a grade. |
| `ReviewCard.tsx` | The front, the button "Show answer", then the back and the four grades. The card turns when the answer is shown, unless animations are off or the device asks for less motion. |
| `useReviewKeys.ts` | The keyboard: Space shows the answer, and the keys 1 to 4 give the grades. |
| `ReviewPage.tsx` | The first due card, and the messages for loading, errors, no due card and a deck that was not found. |
| `ReviewsPage.tsx` | The number of due cards and the due decks in numbered pages, each with the button Review. |
| `useDueDecks.ts`, `useDueTotals.ts` | The queries of `GET /summary/decks?due_only=true` and `GET /summary/due`. The header uses the totals too. |

Both keys start with `DECK_SUMMARIES_KEY`, so every mutation that refreshes the pages of the decks
also refreshes the due decks and the number in the header. The backend filters the decks, because a
due deck may be on any page of the full list.

The frontend computes no due date and keeps no queue. It sends the grade, the scheduler of the
backend moves the card, and the due cards are read again, so the next card comes to the front. This
costs one request for each card and keeps the algorithm in one place. Whether the answer is shown
is state of the screen only; every card has its own component, so the next one starts hidden.

The keyboard listener is on the window, because no element of the review has the focus after a new
card. It leaves alone a key with Ctrl, Alt or Meta, a key that is held down, and Space on a focused
button or link, which the browser already turns into a click.

A grade must not be sent twice. A ref in `ReviewCard` lets only one through, also when a second key
follows before the screen is drawn again. The buttons are off until the due cards are read again. When that
read fails, the page shows the error instead of the old list, which may still start with the
graded card. A review also changes the cards of the deck and the number of due cards of the deck,
so `useReviewCard` marks both as out of date.

The backend refuses a card that is not due with 409, for example one that was already graded in
another window. The page then reads the due cards again and shows the next one.
