# Decks

The feature `decks` lets a user keep named groups of cards. A deck belongs to one user and is
visible only to that user. The table `decks` has these columns:

| Column | Type | Rule |
|:-------|:-----|:-----|
| `id` | `uuid` | The primary key; Python generates it |
| `owner_id` | `uuid` | The foreign key to `users.id`; deleting the user deletes the decks (`ON DELETE CASCADE`) |
| `title` | `varchar(100)` | Not empty; the check constraint `ck_decks_title_not_empty` refuses an empty value |
| `description` | `varchar(1000)` | Never null; the default is an empty text |
| `created_at` | `timestamptz` | The moment of creation; the database sets it |

The constraint `uq_decks_owner_id_title` makes the title unique for one owner. Two users may have
a deck with the same title. The comparison is exact, so `Python` and `python` are two titles.

The endpoints need the header `Authorization: Bearer <token>`. A deck is described by `id`,
`title`, `description` and `created_at`.

| Method and path | Request | Success | Errors |
|:----------------|:--------|:--------|:-------|
| `POST /decks` | JSON: `title` (1 to 100 characters), `description` (optional, at most 1000) | 201: the deck | 401; 409: the title is taken; 422: invalid input |
| `GET /decks` | query: `page`, `page_size` (optional, see [Pagination](../core.md#pagination)) | 200: a page of the decks of the user, newest first | 401; 422: `page` or `page_size` |
| `GET /decks/{deck_id}` | none | 200: the deck | 401; 404 |
| `PATCH /decks/{deck_id}` | JSON: `title`, `description`, both optional | 200: the deck | 401; 404; 409: the title is taken; 422: invalid input |
| `DELETE /decks/{deck_id}` | none | 204: no body | 401; 404 |

The decisions behind them:

- **The owner comes from the token.** `owner_id` is never read from the body. The schemas of a
  request refuse a field that they do not declare (`extra="forbid"`), so a client that sends
  `owner_id` gets 422 and not a silent ignore. A misspelled field in a `PATCH` also gets 422.
- **One 404 for two cases.** The dependency `_get_owned_deck` looks for the deck by its id and its
  owner. A deck of another user and a deck that does not exist give the same answer, so the
  answer does not reveal which ids are in use. Every route that works on one deck uses it.
- **The unique title decides, as the email does.** `create_deck` and `update_deck` do not query
  before the write. They commit, and a violation of `uq_decks_owner_id_title` becomes
  `DeckTitleAlreadyExistsError` and the answer 409. The service reads the name of the violated
  constraint, because another violation, such as a foreign key, is not a problem of the title and
  is raised again.
- **A `PATCH` ignores a missing or `null` field.** Neither the title nor the description can be
  null, so `null` means that the field does not change. Sending the title that the deck already
  has is not a conflict.
- **No separate index on `owner_id`.** The unique constraint starts with `owner_id`, so its index
  already serves the query for the decks of a user.
- **No `relationship()` between `User` and `Deck`.** The service queries by `owner_id`, and the
  cascade is the work of the database. A relationship would add lazy loading, which fails in
  asynchronous code with `MissingGreenlet`.
- **The frontend warns before a delete.** The backend deletes the deck and its cards at once. The
  dialog that asks for a confirmation belongs to the frontend.
