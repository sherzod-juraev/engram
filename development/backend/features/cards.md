# Cards

The feature `cards` keeps the two sides of a flashcard and its scheduling state. A card belongs to
one deck, and the deck belongs to one user, so the owner of a card is found through the deck:
card, deck, user. The table `cards` has no `owner_id`. The table `cards` has these columns:

| Column | Type | Rule |
|:-------|:-----|:-----|
| `id` | `uuid` | The primary key; Python generates it |
| `deck_id` | `uuid` | The foreign key to `decks.id`; deleting the deck deletes its cards (`ON DELETE CASCADE`); the index `ix_cards_deck_id_due` over `deck_id` and `due` serves the list of a deck and the due cards |
| `front` | `varchar(2000)` | Not empty; the check constraint `ck_cards_front_not_empty` refuses an empty value |
| `back` | `varchar(2000)` | Not empty; the check constraint `ck_cards_back_not_empty` refuses an empty value |
| `ease_factor` | `double precision` | At least 1.3, the minimum of SM-2; the check constraint `ck_cards_ease_factor_minimum` refuses a lower value |
| `interval_days` | `integer` | Not negative; the check constraint `ck_cards_interval_days_not_negative` |
| `repetitions` | `integer` | Not negative; the check constraint `ck_cards_repetitions_not_negative` |
| `due` | `timestamptz` | The moment when the card is due for a review |
| `created_at` | `timestamptz` | The moment of creation; the database sets it |

Two cards of one deck may have the same front. The four columns of the scheduling state
(`ease_factor`, `interval_days`, `repetitions` and `due`) have no default in the database. The
scheduler decides the first state, so a default in the table would be a second copy of that
decision. A row without one of them is refused with a NOT NULL error.

The endpoints need the header `Authorization: Bearer <token>`. A card is described by `id`,
`deck_id`, `front`, `back`, `created_at`, `due`, `ease_factor`, `interval_days` and `repetitions`.

| Method and path | Request | Success | Errors |
|:----------------|:--------|:--------|:-------|
| `POST /decks/{deck_id}/cards` | JSON: `front` and `back` (1 to 2000 characters each) | 201: the card | 401; 404: the deck; 422: invalid input |
| `GET /decks/{deck_id}/cards` | query: `page`, `page_size` (optional) | 200: a page of the cards of the deck, newest first | 401; 404: the deck; 422: `page` or `page_size` |
| `GET /decks/{deck_id}/cards/due` | query: `limit` (optional, 1 to 20, default 10) | 200: a list of the cards of the deck that are due, the oldest due date first | 401; 404: the deck; 422: `limit` |
| `GET /cards/{card_id}` | none | 200: the card | 401; 404 |
| `PATCH /cards/{card_id}` | JSON: `front`, `back`, both optional | 200: the card | 401; 404; 422: invalid input |
| `DELETE /cards/{card_id}` | none | 204: no body | 401; 404 |

The decisions behind them:

- **The dependency goes from `cards` to `decks` and never back.** `cards.service` calls
  `decks.service.get_deck` to find out whether the deck belongs to the user, so the rule of
  ownership stays in one place. `decks` does not import `cards`. Two features that import each
  other fail with a partially initialized module, and neither can be tested alone. The models refer
  to each other by the text `"decks.id"`, which needs no import. The test
  `tests/features/test_dependencies.py` fails when another dependency appears.
- **One 404 for two cases.** A deck or a card of another user and one that does not exist give the
  same answer, so the answer does not reveal which ids are in use. The answers differ only in
  their text: `The deck was not found` and `The card was not found`.
- **`get_card` uses two queries on purpose.** It loads the card and then asks `get_deck` whether
  the deck belongs to the user. A single query with a join would copy the rule of ownership into
  a second place. The cost is one more short query.
- **The client cannot send the scheduling state.** The schemas of a request refuse every field that
  they do not declare, so `due`, `ease_factor`, `interval_days`, `repetitions` and `deck_id` in a
  body give 422. The service builds the first state with `new_card`, and `due` is the moment of
  creation, so a new card is due at once.
- **A `PATCH` changes the text and never the state.** A missing or `null` field does not change.
  Reviewing a card is a different action, and the feature [`reviews`](reviews.md) has its own endpoint
  for it.
- **A page is `None` or a page.** `list_cards` returns `None` when the deck is not the user's
  (404, whatever the page), and a page with no items and the total 0 when the deck is the user's
  and has no cards (200).
- **The text is stripped.** A front or a back of spaces only is refused with 422.
- **A card is due when its `due` is not after now.** `list_due_cards` compares `due` with the
  current moment, so a card due exactly now is included. The moment is a parameter of the
  service, and the default is the clock of the server. The endpoint does not take it from the
  client, because a client that sets it could read the cards that are not due yet.
- **The most overdue card comes first.** The order is `due`, the oldest first, and `id` when two
  dates are equal. A card that has waited the longest is the most likely to be forgotten. The
  order is by the due date and not by the creation date, and the two differ after a review.
- **The limit replaces the offset.** `limit` is from 1 to 20, and the default is 10. A graded card
  gets a due date in the future and leaves the list, so the next request returns the next cards.
  An offset would skip the cards that moved up. A deck without due cards gives 200 and an empty
  list, and a deck that is not the user's gives 404, as the list of cards does.
- **One index serves the due cards and the cards of a deck.** The index `ix_cards_deck_id_due`
  starts with `deck_id`, so it also finds the cards of a deck for the list and for the delete of a
  deck. It replaced `ix_cards_deck_id`, which would only have been a second copy of its beginning.
  The naming convention names an index after all of its columns, so the two names differ.
- **One function reads a card for a change that depends on its state.** `get_card_for_update` reads
  the card with `FOR UPDATE`, so a second request for the same card waits until the first one
  commits or rolls back. Only then does it check the owner, with the same rule as `get_card`. The
  function is in `cards`, so the feature `reviews` imports `cards` and not `decks`. The query
  replaces the values of a card that the session has loaded before (`populate_existing`), so the
  caller sees the state that the lock protects.
- **The counts are not in the deck yet.** The counts of a deck (`card_count`, `due_count`) are not
  part of the deck. A later read-only module will provide them, so that `decks` does not import
  `cards`.
