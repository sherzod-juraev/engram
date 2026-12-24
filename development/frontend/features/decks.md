# Decks

The folder `src/features/decks/` holds the page of the decks. It reads `GET /summary/decks`, which
gives each deck with `card_count` and `due_count`, newest first, in numbered pages.

| File | Holds |
|:-----|:------|
| `types.ts` | `DeckSummary`, one deck with its two numbers, `DeckRead`, the answer of `POST /decks` and `PATCH /decks/{id}`, and `DeckCreate` and `DeckUpdate`, their bodies. |
| `api.ts` | `fetchDeckSummaries(page, token)`, `fetchDeck`, `createDeck`, `updateDeck`, `deleteDeck` and `PAGE_SIZE`, which is 12, so that a grid of 1, 2 or 3 columns fills every row. |
| `deckCache.ts` | The first part of the query key of the pages (`DECK_SUMMARIES_KEY`) and `invalidateDeckSummaries`, which marks every cached page as out of date. The query and the three mutations share them, so the key is written once. |
| `useDeckSummaries.ts` | The query of one page. The number of the page is part of the query key, so each page has its own place in the cache, and a page that was seen before shows at once. `keepPreviousData` keeps the old page on the screen while the new one loads, so the list does not flash empty. |
| `useDeck.ts` | The query of one deck, with the key `['deck', id]`. The page of the cards uses it for the title. |
| `DeckCard.tsx` | One deck: the title, which is a link to the cards of the deck, the description, number of cards and number of due cards, the Review link and the menu with View, Edit and Delete. The card only reports a click; the page owns the dialogs. |
| `useCreateDeck.ts`, `useUpdateDeck.ts`, `useDeleteDeck.ts` | The mutations. Each one marks every cached page of the decks as out of date after a success. |
| `DeckFields.tsx` | The two controlled inputs of a deck, the title and the description. The dialogs that create and edit a deck both use them. |
| `CreateDeckModal.tsx` | The dialog that creates a deck. |
| `EditDeckModal.tsx` | The dialog that changes the title and the description. Its fields start with the values of the deck. |
| `DeleteDeckModal.tsx` | The dialog that asks for a confirmation before a delete and says how many cards go with the deck. |
| `formErrors.ts` | `describeDeckError` decides where a failed answer is shown: a 409 answer under the title, a 422 answer under the field that it names, everything else in an alert above the fields. The create form and the edit dialog share it. |
| `DecksPage.tsx` | The button New deck, the list in a responsive grid, the controls of the pages, the open dialog, and the messages for loading, errors and an empty list. |

The page number and the buttons of the pages are the same as on the page of the cards, so they live
in [`shared/pagination`](../ARCHITECTURE.md#pages-of-a-list). The number is in the address, `/decks?page=2`.

A page after the last one is not an error of the backend: it answers 200 with no items, because the
user may have deleted decks while the page was open. The page then opens the last page, and page 1
when the list is empty. This waits until the old page is no longer a stand-in, so a page that is
still loading is not mistaken for a missing one.

A deck is created in `CreateDeckModal`, which the button New deck beside the title opens, and also
the button of the empty state. A dialog keeps the list right under the title, and it works like the
dialogs that edit and delete. After a success the dialog closes and the page opens page 1, because
the new deck is the newest and so it is first there. The cache of the queries is a copy of what the server said,
and a new deck makes the copy wrong: the deck is missing and the pages have moved. `useCreateDeck`
therefore marks every page under the key `deckSummaries` as out of date. The page on the screen is
read again at once, and the other pages are read again when the user opens them. This is safer than
adding the deck to the copy by hand, because the backend also counts the cards.

Each card has the buttons Edit and Delete. A click only tells the page, and the page opens
`EditDeckModal` or `DeleteDeckModal` for that deck. The page owns the dialog, and not the card,
because a new read of the list can remove a card (a deck deleted in another tab) while its dialog
still shows a message. A dialog is mounted only while it is open, so every opening starts from the
current values of the deck, without an old message.

The edit dialog sends both fields with `PATCH /decks/{id}`. A taken title (409) and an invalid
value (422) are shown in the dialog, which stays open and keeps the text. A 404 answer means that
the deck is gone; the dialog shows the message, and the list is read again so that the card
disappears. A delete cannot be undone and takes the cards of the deck with it, so nothing is sent
until the user confirms, and the dialog names the number of cards. A 404 answer to a delete counts
as a success, because the deck is gone, which is what the user wanted. After a delete the list is
read again. If the deleted deck was the only one on the last page, that page is now empty, and the
rule for a page after the last one opens the new last page.

The numbers of a deck are counted by the backend at the moment of the request. The query is
read again when the window gets the focus, so the numbers stay close to the truth after a review.
