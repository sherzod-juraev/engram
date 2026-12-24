# Summary

The feature `summary` gives the pages that show many decks at once the numbers that no single
feature owns. The number of cards of a deck is about `cards`, but the deck belongs to `decks`, and
`decks` cannot import `cards`, because `cards` already imports `decks`. So `summary` is a
read-only feature that imports both, and neither of them knows it. It owns no table and has no
`models.py`, so it appears only in `features/api.py`. The numbers are counted at each request and
never stored, so a review, a new card or a delete cannot leave them stale.

Both endpoints need the header `Authorization: Bearer <token>`.

| Method and path | Request | Success | Errors |
|:----------------|:--------|:--------|:-------|
| `GET /summary/due` | none | 200: `due_count` and `deck_count`, the due cards of the user and the decks that hold them | 401 |
| `GET /summary/decks` | query: `page`, `page_size`, `due_only` (optional) | 200: a page of the decks of the user, newest first | 401; 422: `page` or `page_size` |

With `due_only=true` the list keeps only the decks with a due card, and `total` counts only these
decks. The filter is applied in the database before the page is cut, so a due deck is never hidden
on a later page. The default is `false`.

Each item has the fields of a deck and two numbers:

| Field | Type | Meaning |
|:------|:-----|:--------|
| `id`, `title`, `description`, `created_at` | | The same as in `DeckRead` of the feature `decks` |
| `card_count` | integer | The number of cards in the deck; zero for a deck without cards |
| `due_count` | integer | The number of cards that are due now; never greater than `card_count` |

The decisions behind it:

- **One query for the whole page.** The decks are joined to their cards with a left join and
  grouped by deck. A left join keeps a deck without cards, which an inner join would drop from the
  list. `count(cards.id)` skips the empty side of the join, while `count(*)` would give one for a
  deck without cards. A query for each deck would send one query more for every deck, so a test
  checks that the number of queries, which is two (the page and the total), does not depend on
  the number of decks or on the page size.
- **A card is due when `due <= now`**, the rule of the list of the due cards, with the boundary
  included. The server clock gives `now`, and the client cannot send it.
- **The path starts with `/summary`.** A path such as `/decks/summary` would meet
  `/decks/{deck_id}`, which reads the word as the id of a deck and answers 422.
- **The order and the owner are those of `GET /decks`.** The same page has the same decks in the
  same order, and the same `total`, which comes from `count_decks` of the feature `decks` and
  counts decks, not the rows of the join, so a deck with many cards counts once. The decks and the
  cards of other users are never listed or counted. A user without decks gets a page with no items.
- **The service returns a plain dataclass, `DeckSummary`.** The service knows nothing about HTTP
  and schemas. The schema `DeckSummaryRead` extends `DeckRead` and reads the dataclass by
  attribute.
- **The dependency goes from `summary` to `cards` and `decks` and never back.** The list `ALLOWED`
  of `tests/features/test_dependencies.py` names both.
