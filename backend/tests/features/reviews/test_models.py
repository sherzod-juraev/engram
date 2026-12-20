"""Test the rules that the database enforces for the table ``reviews``."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import delete, func, select, text
from sqlalchemy.exc import IntegrityError

from engram.features.cards.models import Card
from engram.features.decks.models import Deck
from engram.features.reviews.models import Review
from engram.features.users.models import User
from engram.scheduler import Grade
from engram.scheduler.sm2 import MIN_EASE_FACTOR
from tests.helpers import new_email

pytestmark = pytest.mark.anyio

NOW = datetime(2026, 1, 1, tzinfo=UTC)

# The columns that carry the grade, the moment and the two states. None of them has a default.
STATE_COLUMNS = [
    "grade",
    "reviewed_at",
    "ease_factor_before",
    "ease_factor_after",
    "interval_days_before",
    "interval_days_after",
    "repetitions_before",
    "repetitions_after",
    "due_before",
    "due_after",
]


async def make_user(session) -> User:
    """Insert a user, who can own decks."""
    user = User(email=new_email(), password_hash="hash")
    session.add(user)
    await session.flush()
    return user


async def make_deck(session, owner: User | None = None, title: str = "English") -> Deck:
    """Insert a deck, for a new user unless an owner is given."""
    deck = Deck(owner_id=(owner or await make_user(session)).id, title=title)
    session.add(deck)
    await session.flush()
    return deck


async def make_card(session, deck: Deck | None = None) -> Card:
    """Insert a card in the initial state, in a new deck unless a deck is given."""
    card = Card(
        deck_id=(deck or await make_deck(session)).id,
        front="cat",
        back="mushuk",
        ease_factor=2.5,
        interval_days=0,
        repetitions=0,
        due=NOW,
    )
    session.add(card)
    await session.flush()
    return card


def make_review(card_id: uuid.UUID, **changes: object) -> Review:
    """Build the review of a first ``good`` answer, with the given fields replaced."""
    fields: dict[str, object] = {
        "card_id": card_id,
        "grade": "good",
        "reviewed_at": NOW,
        "ease_factor_before": 2.5,
        "ease_factor_after": 2.5,
        "interval_days_before": 0,
        "interval_days_after": 1,
        "repetitions_before": 0,
        "repetitions_after": 1,
        "due_before": NOW,
        "due_after": NOW + timedelta(days=1),
    }
    return Review(**{**fields, **changes})


async def count_reviews(session, card_id: uuid.UUID) -> int:
    """Count the reviews of a card."""
    count = await session.scalar(
        select(func.count()).select_from(Review).where(Review.card_id == card_id)
    )
    return int(count)


async def test_id_is_set_and_the_times_keep_their_time_zone(session) -> None:
    """Python sets the id, and the moments come back as times with a time zone."""
    card = await make_card(session)
    review = make_review(card.id)
    session.add(review)
    await session.flush()
    await session.refresh(review)

    assert isinstance(review.id, uuid.UUID)
    assert review.reviewed_at == NOW
    assert review.due_before == NOW
    assert review.due_after == NOW + timedelta(days=1)
    assert review.due_after.tzinfo is not None


@pytest.mark.parametrize("grade", [member.name.lower() for member in Grade])
async def test_every_grade_of_the_scheduler_is_stored(session, grade: str) -> None:
    """The names of the grades are the names of the members of ``Grade``, in lowercase."""
    card = await make_card(session)
    session.add(make_review(card.id, grade=grade))

    await session.flush()


@pytest.mark.parametrize("grade", ["", "bad", "GOOD", "4", "good "])
async def test_any_other_grade_is_refused(session, grade: str) -> None:
    """The check constraint accepts the four names exactly and nothing else."""
    card = await make_card(session)
    session.add(make_review(card.id, grade=grade))

    with pytest.raises(IntegrityError, match="ck_reviews_grade_valid"):
        await session.flush()


@pytest.mark.parametrize(
    ("field", "constraint"),
    [
        ("ease_factor_before", "ck_reviews_ease_factor_before_minimum"),
        ("ease_factor_after", "ck_reviews_ease_factor_after_minimum"),
    ],
)
async def test_the_minimum_ease_factor_is_allowed_and_a_lower_one_is_refused(
    session, field: str, constraint: str
) -> None:
    """The limit is the minimum of the scheduler, for the state before and the state after."""
    card = await make_card(session)
    session.add(make_review(card.id, **{field: MIN_EASE_FACTOR}))
    await session.flush()

    session.add(make_review(card.id, **{field: MIN_EASE_FACTOR - 0.01}))
    with pytest.raises(IntegrityError, match=constraint):
        await session.flush()


@pytest.mark.parametrize(
    ("field", "constraint"),
    [
        ("interval_days_before", "ck_reviews_interval_days_before_not_negative"),
        ("interval_days_after", "ck_reviews_interval_days_after_not_negative"),
        ("repetitions_before", "ck_reviews_repetitions_before_not_negative"),
        ("repetitions_after", "ck_reviews_repetitions_after_not_negative"),
    ],
)
async def test_a_negative_number_is_refused_and_zero_is_allowed(
    session, field: str, constraint: str
) -> None:
    """An interval and a number of repetitions can be zero, but never below it."""
    card = await make_card(session)
    session.add(make_review(card.id, **{field: 0}))
    await session.flush()

    session.add(make_review(card.id, **{field: -1}))
    with pytest.raises(IntegrityError, match=constraint):
        await session.flush()


@pytest.mark.parametrize("field", STATE_COLUMNS)
async def test_each_column_of_the_state_has_no_default(session, field: str) -> None:
    """A row without one of these columns is refused, so the code cannot forget it.

    The test inserts the row with plain SQL and leaves one column out. An ORM object would send
    ``NULL`` for the missing attribute and hide a default of the database. Each column is left
    out alone, so a default on any one of them is found.
    """
    card = await make_card(session)
    values = {
        "grade": "good",
        "reviewed_at": NOW,
        "ease_factor_before": 2.5,
        "ease_factor_after": 2.5,
        "interval_days_before": 0,
        "interval_days_after": 1,
        "repetitions_before": 0,
        "repetitions_after": 1,
        "due_before": NOW,
        "due_after": NOW,
    }
    del values[field]
    columns = ", ".join(["id", "card_id", *values])
    placeholders = ", ".join([":id", ":card_id", *(f":{key}" for key in values)])
    statement = text(f"INSERT INTO reviews ({columns}) VALUES ({placeholders})")
    parameters = {"id": uuid.uuid4(), "card_id": card.id, **values}

    with pytest.raises(IntegrityError, match=f'null value in column "{field}"'):
        await session.execute(statement, parameters)


async def test_unknown_card_is_refused(session) -> None:
    """The foreign key refuses a review whose card does not exist."""
    session.add(make_review(uuid.uuid4()))

    with pytest.raises(IntegrityError, match="fk_reviews_card_id_cards"):
        await session.flush()


async def test_a_card_may_have_many_reviews_with_the_same_content(session) -> None:
    """There is no unique constraint: the user can give the same grade at the same moment."""
    card = await make_card(session)
    session.add_all([make_review(card.id), make_review(card.id)])

    await session.flush()

    assert await count_reviews(session, card.id) == 2


async def test_deleting_a_card_deletes_its_reviews_only(session) -> None:
    """The database cascades the delete, and the reviews of another card stay."""
    removed = await make_card(session)
    kept = await make_card(session)
    session.add_all([make_review(removed.id), make_review(kept.id)])
    await session.flush()
    kept_id, removed_id = kept.id, removed.id

    await session.execute(delete(Card).where(Card.id == removed_id))

    assert await count_reviews(session, removed_id) == 0
    assert await count_reviews(session, kept_id) == 1


async def test_deleting_a_review_keeps_its_card(session) -> None:
    """A review does not own its card, so the card is still there."""
    card = await make_card(session)
    review = make_review(card.id)
    session.add(review)
    await session.flush()
    card_id, review_id = card.id, review.id

    await session.execute(delete(Review).where(Review.id == review_id))

    assert await session.scalar(select(Card.id).where(Card.id == card_id)) == card_id


async def test_deleting_a_deck_deletes_the_reviews_of_its_cards(session) -> None:
    """The delete follows the chain deck, card, review, all in the database."""
    deck = await make_deck(session)
    card = await make_card(session, deck)
    session.add(make_review(card.id))
    await session.flush()
    deck_id, card_id = deck.id, card.id

    await session.execute(delete(Deck).where(Deck.id == deck_id))

    assert await count_reviews(session, card_id) == 0


async def test_deleting_a_user_deletes_the_reviews_of_the_whole_chain(session) -> None:
    """The delete follows the chain user, deck, card, review, all in the database."""
    owner = await make_user(session)
    card = await make_card(session, await make_deck(session, owner))
    session.add(make_review(card.id))
    await session.flush()
    owner_id, card_id = owner.id, card.id

    await session.execute(delete(User).where(User.id == owner_id))

    assert await count_reviews(session, card_id) == 0


async def test_the_table_has_the_index_over_card_id_and_reviewed_at_and_no_other_one(
    session,
) -> None:
    """The index serves the history of a card in the order of time and the delete of a card."""
    result = await session.execute(
        text("SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'reviews'")
    )
    indexes = {row[0]: row[1] for row in result.all()}

    assert set(indexes) == {"pk_reviews", "ix_reviews_card_id_reviewed_at"}
    assert indexes["ix_reviews_card_id_reviewed_at"].endswith("USING btree (card_id, reviewed_at)")


@pytest.mark.parametrize(
    "query",
    [
        "SELECT * FROM reviews WHERE card_id = :card_id ORDER BY reviewed_at",
        "SELECT * FROM reviews WHERE card_id = :card_id",
    ],
    ids=["history of a card", "reviews of a card"],
)
async def test_the_queries_by_card_use_the_index(session, query: str) -> None:
    """The planner reaches the reviews of a card through the index, for both queries.

    A table with a few rows is read in full, whatever the indexes are, so the test forbids a
    sequential scan for the transaction. The planner then uses an index only if one can serve
    the query. ``SET LOCAL`` ends with the transaction of the test.
    """
    card = await make_card(session)
    await session.execute(text("SET LOCAL enable_seqscan = off"))

    result = await session.execute(text(f"EXPLAIN {query}"), {"card_id": card.id})
    plan = "\n".join(row[0] for row in result.all())

    assert "ix_reviews_card_id_reviewed_at" in plan
