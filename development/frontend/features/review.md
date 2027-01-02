# Review

The folder `src/features/reviews/` holds the review page, `/reviews/:deckId`, the reviews page,
`/reviews`, which lists the decks with due cards, and the [history of a card](#history-of-a-card),
`/cards/:cardId/history`. The button
Review of a deck with due cards and the button "Review due cards" of the page of the cards lead to
it.

| File | Holds |
|:-----|:------|
| `types.ts` | `Grade`: `again`, `hard`, `good` or `easy`. `Review`, one entry of the history, `IntervalRule`, `Explanation` and `DueTotals`. |
| `api.ts` | `fetchDueCards`, which reads `GET /decks/{deck_id}/cards/due`, and `reviewCard`, which sends the grade to `POST /cards/{card_id}/reviews`. `fetchReviews` reads one page of 20 of `GET /cards/{card_id}/reviews`, and `fetchExplanation` reads `GET /cards/{card_id}/explanation`. |
| `useDueCards.ts` | The query of the due cards. The list is not kept after the page is left. |
| `useReviewCard.ts` | The mutation of a grade. |
| `ReviewCard.tsx` | The front, the button "Show answer", then the back and the four grades. The card turns when the answer is shown, unless animations are off or the device asks for less motion. |
| `useReviewKeys.ts` | The keyboard: Space shows the answer, and the keys 1 to 4 give the grades. |
| `ReviewPage.tsx` | The first due card, and the messages for loading, errors, no due card and a deck that was not found. |
| `ReviewsPage.tsx` | The number of due cards and the due decks in numbered pages, each with the button Review. |
| `useDueDecks.ts`, `useDueTotals.ts` | The queries of `GET /summary/decks?due_only=true` and `GET /summary/due`. The header uses the totals too. |
| `HistoryPage.tsx` | The front of a card and its reviews in numbered pages, with the messages for loading, errors, no review and a card that was not found. |
| `ReviewItem.tsx` | One review: the grade, the moment, and the interval and the ease factor before and after. |
| `useReviewHistory.ts` | The query of one page of the history. |
| `DueExplanation.tsx`, `useExplanation.ts` | The block "Why this due date?" and its query. |
| `ForgettingCurve.tsx`, `recall.ts` | The block "Estimated recall", drawn as SVG, and the formula of the estimate. |
| `format.ts` | The labels of the grades and the text of a number of days and of a moment. |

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

## History of a card

The item History in the menu of a card leads to `/cards/:cardId/history`. It is a page and not a
dialog, because the list is split into pages and each page has an address. The page is in
`reviews`, since `cards` never imports `reviews`; the menu only links by the address.

The page reads the card and one page of its reviews at the same time, then the deck of the card for
its title in the breadcrumbs. A 404 answer from the card or the history means that the card is not
there (a foreign card and an unknown card give the same answer). The history is read again on each
visit, so a grade that was just given is in the list without an extra invalidation.

The block "Why this due date?" shows one text for each rule of the backend. The frontend does not
decide which rule applied, and it takes every number from the last review. It only compares `due`
with the clock of the browser to say whether the card is due now. The block has its own query and
its own error with the button Retry, so a failure there leaves the history on the screen. The
numbers of a multiplied interval are joined by "≈", because the backend rounds to whole days.

The block "Estimated recall" draws a forgetting curve from the last review. SM-2 says nothing about
memory, so the curve is an assumption: the chance to recall is 90 percent on the due date and
`0.9 ^ (days / interval)` at every other moment. It is not learned from the reviews of the user,
the page says so, and every card has the same shape, stretched by its interval. The formula is in
the frontend, because it changes no scheduling decision. The range is two intervals, or longer for a
card that is later than that. The curve uses the answer of the explanation, so it needs no request
of its own, and a card without a review has no curve. It is plain SVG without a chart library.
