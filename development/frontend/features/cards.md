# Cards

The folder `src/features/cards/` holds the page of one deck. The address `/decks/:deckId` names
the deck, and `useParams` reads it. The page reads `GET /decks/{deck_id}/cards` in numbered pages
of 10, newest first, and `GET /decks/{id}` for the title.

| File | Holds |
|:-----|:------|
| `types.ts` | `Card`, as `CardRead` of the backend gives it, with the fields of the scheduling state, `CardCreate`, the body of a new card, and `CardUpdate`, the body of a change. |
| `api.ts` | `fetchCards(deckId, page, token)`, `fetchCard`, `createCard`, `updateCard`, `deleteCard` and `PAGE_SIZE`, which is 10, because a side can be long. |
| `useCards.ts` | The query of one page. The key is `['cards', deckId, page]`, so the cards of two decks never share a place in the cache. `keepPreviousData` keeps the old page on the screen while the new one loads. |
| `CardItem.tsx` | One card with both sides and the menu with History, Edit and Delete. Both sides are Markdown. The front shows two lines and the back three; the button Show more appears only when a text is cut. |
| `shared/components/Markdown.tsx`, `MarkdownBody.tsx` | The formatted text of a side, on the cards and in the review. The library is loaded on demand. A single line break stays, HTML stays text, images are not shown and links open in a new tab. |
| `useCard.ts` | The query of one card, used by the [history page](review.md#history-of-a-card). |
| `cardCache.ts` | The first part of the query key (`CARDS_KEY`) and `invalidateCards`, which marks the pages of one deck as out of date. |
| `useCreateCard.ts`, `useUpdateCard.ts`, `useDeleteCard.ts` | The mutations. |
| `CardFields.tsx` | The two controlled inputs of a card with the switch between Write and Preview. The dialogs that create and edit a card both use them. |
| `CreateCardModal.tsx` | The dialog that creates cards, one after the other. |
| `EditCardModal.tsx` | The dialog that changes the front and the back. |
| `DeleteCardModal.tsx` | The dialog that asks for a confirmation before a delete. |
| `formErrors.ts` | `describeCardError` decides where a failed answer is shown: a 422 answer under the field that it names, everything else in an alert above the fields. |
| `CardsPage.tsx` | The breadcrumbs, the title with the buttons Review due cards and New card at its right end, the list, the controls of the pages, and the messages for loading, errors, a deck without cards and a deck that was not found. |

The title and the cards are two queries that start together. A 404 answer from either of them
means that the user has no such deck (a foreign deck and an unknown deck give the same answer), and
the page says so. Any other failure of the title leaves the cards on the screen under the title
"Cards". The cards form a grid of three, two or one columns, and a card lifts on hover unless animations are off. The list shows both sides of a card, because a user who manages cards must see both; the
[review page](review.md) shows the front first.

A card is created in `CreateCardModal`. Cards are often typed one after the other, so the dialog
stays open after a success: it clears the fields, puts the cursor back into the front field and
says how many cards were added. The page opens page 1, where the new card is first. One new
card makes two copies in the cache wrong: the pages of the cards of this deck, and the pages of the
decks, which count the cards and the due cards. `useCreateCard` marks both as out of date. This is
why `cards` also imports `invalidateDeckSummaries` of `decks`. A 404 answer means that the deck is
gone, so the cards are read again and the page says that the deck was not found.

The buttons of a card open `EditCardModal` or `DeleteCardModal`, and `CardsPage` owns the dialog,
as on the page of the decks. A change of the text marks only the pages of the cards of the deck as
out of date, because no number of the decks changes. It does not change the review schedule. A
delete marks the decks too. A 404 answer to a delete counts as a success, and a 404 answer to a
change shows the message and reads the list again. If the deleted card was the only one on the last
page, the rule for a page after the last one opens the new last page.
