# Reviews

The feature `reviews` lets a user grade a card and keeps the history of the grades. A review changes
the scheduling state of the card and writes one row to the table `reviews`. A review is owned
through its card: review, card, deck, user. The table `reviews` has no `owner_id`. It has these
columns:

| Column | Type | Rule |
|:-------|:-----|:-----|
| `id` | `uuid` | The primary key; Python generates it |
| `card_id` | `uuid` | The foreign key to `cards.id`; deleting the card deletes its reviews (`ON DELETE CASCADE`), and so does the delete of its deck or of its user; the index `ix_reviews_card_id_reviewed_at` over `card_id` and `reviewed_at` serves the history of a card in the order of time |
| `grade` | `varchar(5)` | `again`, `hard`, `good` or `easy`; the check constraint `ck_reviews_grade_valid` refuses any other text |
| `reviewed_at` | `timestamptz` | The moment of the review; the application gives it |
| `ease_factor_before`, `ease_factor_after` | `double precision` | The ease factor of the card before and after the review; at least 1.3; the check constraints `ck_reviews_ease_factor_before_minimum` and `ck_reviews_ease_factor_after_minimum` |
| `interval_days_before`, `interval_days_after` | `integer` | The interval before and after; not negative; the check constraints `ck_reviews_interval_days_before_not_negative` and `ck_reviews_interval_days_after_not_negative` |
| `repetitions_before`, `repetitions_after` | `integer` | The repetitions before and after; not negative; the check constraints `ck_reviews_repetitions_before_not_negative` and `ck_reviews_repetitions_after_not_negative` |
| `due_before`, `due_after` | `timestamptz` | The due date of the card before and after the review |

The ten columns after `card_id` have no default in the database. The application takes them from
the card and from the scheduler, so a default would be a second copy of that decision.

All endpoints need the header `Authorization: Bearer <token>`.

| Method and path | Request | Success | Errors |
|:----------------|:--------|:--------|:-------|
| `POST /cards/{card_id}/reviews` | JSON: `grade`, one of `again`, `hard`, `good` and `easy` | 201: the card with its new state, in the same form as in the feature `cards` | 401; 404: the card; 409: the card is not due; 422: invalid input |
| `GET /cards/{card_id}/reviews` | Query: `page` and `page_size` | 200: a page of reviews, the newest first, each with `id`, `grade`, `reviewed_at` and the state before and after | 401; 404: the card; 422: invalid query |
| `GET /cards/{card_id}/explanation` | | 200: `due`, `rule` and `last_review` | 401; 404: the card; 422: invalid id |

The decisions behind it:

- **The client sends only the grade.** The schema `ReviewCreate` refuses every other field, so `due`,
  `ease_factor`, `interval_days`, `repetitions`, `card_id` and a moment in a body give 422. The
  server clock gives the moment, and the scheduler computes the new state from the state of the
  card.
- **A review is one transaction.** `review_card` locks the card, asks the scheduler for the new
  state, changes the card, adds the review and commits once. If the insert of the review fails,
  the change of the card is not saved either, so the card and its history cannot disagree.
- **The card is locked first, so the history is a chain.** Two requests that grade the same card
  at the same time would both read the same old state, and both would compute from it. One result
  would be lost, and the two reviews would show the same state before. With the lock, the second
  request waits and reads the state that the first one wrote, so the state after one review is the
  state before the next one. The lock is held until the commit. The review makes no call to
  another service, so the wait is short.
- **The state before and after is stored with the review.** The history stays true if the
  scheduler changes later, and the reason for a due date can be shown without a new calculation.
- **A card cannot be reviewed before it is due.** The request gives 409, `The card is not due yet`,
  and nothing is written. The scheduler does not use the elapsed time, so an early review would
  move the card forward as if the whole interval had passed. This could happen when the review
  page was open in two windows. The check runs after the lock, so of two parallel reviews only
  one succeeds. The scheduler itself has no such rule: it stays the plain SM-2.
- **One 404 for two cases.** A card of another user and a card that does not exist give the same
  answer, `The card was not found`, and nothing is written.
- **The dependency goes from `reviews` to `cards`.** The service calls `get_card_for_update`, so
  the rule of ownership stays in `cards` and in `decks`. The list `ALLOWED` of
  `tests/features/test_dependencies.py` names the dependency.
- **A grade has two forms.** The request and the table use the lowercase names, and the scheduler
  uses the members of `Grade`, whose values are the SM-2 qualities. `ReviewCreate.to_grade`
  converts one to the other. The schema lists the four names itself, and a test checks that they
  are the names of `Grade`, so a new grade of the scheduler cannot be forgotten in one place.
- **The history is paged and read without a lock.** The page has the shared form of
  `core/pagination.py`. A card that was never reviewed gives an empty page, and a card of another
  user gives 404.
- **The backend says why a card is due.** `rule` is `new`, `first_pass`, `second_pass`,
  `multiplied` or `lapse`, and `last_review` is the newest review, in the same form as in the
  history, or null for `new`. The scheduler names the rule (see [the scheduler](../scheduler.md)),
  so the client does not repeat the conditions of the algorithm. The rule comes from the review and
  not from the card, because a new card and a card after AGAIN both have no repetitions.
