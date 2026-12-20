"""Test the rules that the database enforces for the table ``cards``."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

import pytest
from sqlalchemy import delete, select, text
from sqlalchemy.exc import IntegrityError

from engram.features.cards.models import Card
from engram.features.decks.models import Deck
from engram.features.users.models import User
from engram.scheduler.sm2 import MIN_EASE_FACTOR
from tests.helpers import new_email

pytestmark = pytest.mark.anyio

NOW = datetime(2026, 1, 1, tzinfo=UTC)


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


def make_card(deck_id: uuid.UUID, **changes: object) -> Card:
    """Build a card in the initial scheduling state, with the given fields replaced."""
    fields: dict[str, object] = {
        "deck_id": deck_id,
        "front": "cat",
        "back": "mushuk",
        "ease_factor": 2.5,
        "interval_days": 0,
        "repetitions": 0,
        "due": NOW,
    }
    return Card(**{**fields, **changes})


async def test_id_and_created_at_are_set(session) -> None:
    """Python sets the id, and the database sets the time of creation, with a time zone."""
    deck = await make_deck(session)
    card = make_card(deck.id)
    session.add(card)
    await session.flush()
    await session.refresh(card)

    assert isinstance(card.id, uuid.UUID)
    assert card.created_at.tzinfo is not None
    assert card.due == NOW


async def test_two_cards_of_a_deck_may_have_the_same_front(session) -> None:
    """There is no unique constraint on the text, because one word can have two meanings."""
    deck = await make_deck(session)
    session.add_all([make_card(deck.id), make_card(deck.id, back="other meaning")])

    await session.flush()


@pytest.mark.parametrize(
    ("field", "constraint"),
    [("front", "ck_cards_front_not_empty"), ("back", "ck_cards_back_not_empty")],
)
async def test_an_empty_text_is_refused(session, field: str, constraint: str) -> None:
    """The check constraints refuse an empty front and an empty back."""
    deck = await make_deck(session)
    session.add(make_card(deck.id, **{field: ""}))

    with pytest.raises(IntegrityError, match=constraint):
        await session.flush()


async def test_the_minimum_ease_factor_is_allowed_and_a_lower_one_is_refused(session) -> None:
    """The limit is the minimum of the scheduler: it passes, and a little less does not."""
    deck = await make_deck(session)
    session.add(make_card(deck.id, ease_factor=MIN_EASE_FACTOR))
    await session.flush()

    session.add(make_card(deck.id, ease_factor=MIN_EASE_FACTOR - 0.01))
    with pytest.raises(IntegrityError, match="ck_cards_ease_factor_minimum"):
        await session.flush()


@pytest.mark.parametrize(
    ("field", "constraint"),
    [
        ("interval_days", "ck_cards_interval_days_not_negative"),
        ("repetitions", "ck_cards_repetitions_not_negative"),
    ],
)
async def test_a_negative_number_is_refused_and_zero_is_allowed(
    session, field: str, constraint: str
) -> None:
    """The interval and the number of repetitions can be zero, but never below it."""
    deck = await make_deck(session)
    session.add(make_card(deck.id, **{field: 0}))
    await session.flush()

    session.add(make_card(deck.id, **{field: -1}))
    with pytest.raises(IntegrityError, match=constraint):
        await session.flush()


@pytest.mark.parametrize("field", ["ease_factor", "interval_days", "repetitions", "due"])
async def test_each_scheduling_column_has_no_default(session, field: str) -> None:
    """A row without one of the scheduling columns is refused, so the code cannot forget it.

    The test inserts the row with plain SQL and leaves one column out. An ORM object would send
    ``NULL`` for the missing attribute and hide a default of the database. Each column is left
    out alone, so a default on any one of them is found.
    """
    deck = await make_deck(session)
    values = {"ease_factor": 2.5, "interval_days": 0, "repetitions": 0, "due": NOW}
    del values[field]
    columns = ", ".join(["id", "deck_id", "front", "back", *values])
    placeholders = ", ".join([":id", ":deck_id", ":front", ":back", *(f":{key}" for key in values)])
    statement = text(f"INSERT INTO cards ({columns}) VALUES ({placeholders})")
    parameters = {
        "id": uuid.uuid4(),
        "deck_id": deck.id,
        "front": "cat",
        "back": "mushuk",
        **values,
    }

    with pytest.raises(IntegrityError, match=f'null value in column "{field}"'):
        await session.execute(statement, parameters)


async def test_unknown_deck_is_refused(session) -> None:
    """The foreign key refuses a card whose deck does not exist."""
    session.add(make_card(uuid.uuid4()))

    with pytest.raises(IntegrityError, match="fk_cards_deck_id_decks"):
        await session.flush()


async def test_deleting_a_deck_deletes_its_cards_only(session) -> None:
    """The database cascades the delete, and the cards of another deck stay."""
    removed = await make_deck(session, title="removed")
    kept = await make_deck(session, title="kept")
    session.add_all([make_card(removed.id), make_card(kept.id)])
    await session.flush()
    kept_id, removed_id = kept.id, removed.id

    await session.execute(delete(Deck).where(Deck.id == removed_id))

    decks_with_cards = (await session.execute(select(Card.deck_id))).scalars().all()
    assert kept_id in decks_with_cards
    assert removed_id not in decks_with_cards


async def test_deleting_a_card_keeps_its_deck(session) -> None:
    """A card does not own its deck, so the deck is still there."""
    deck = await make_deck(session)
    card = make_card(deck.id)
    session.add(card)
    await session.flush()
    deck_id, card_id = deck.id, card.id

    await session.execute(delete(Card).where(Card.id == card_id))

    assert await session.scalar(select(Deck.id).where(Deck.id == deck_id)) == deck_id


async def test_deleting_a_user_deletes_the_decks_and_the_cards(session) -> None:
    """The delete follows the chain user, deck, card, all in the database."""
    owner = await make_user(session)
    deck = await make_deck(session, owner)
    session.add(make_card(deck.id))
    await session.flush()
    owner_id, deck_id = owner.id, deck.id

    await session.execute(delete(User).where(User.id == owner_id))

    assert await session.scalar(select(Card.id).where(Card.deck_id == deck_id)) is None


async def test_the_table_has_the_index_over_deck_id_and_due_and_no_other_one(session) -> None:
    """The index serves the query for the due cards, and the old index on ``deck_id`` is gone.

    The new index starts with ``deck_id``, so the old one is redundant. Only the index of the
    primary key and the new index must remain.
    """
    result = await session.execute(
        text("SELECT indexname, indexdef FROM pg_indexes WHERE tablename = 'cards'")
    )
    indexes = {row[0]: row[1] for row in result.all()}

    assert set(indexes) == {"pk_cards", "ix_cards_deck_id_due"}
    assert indexes["ix_cards_deck_id_due"].endswith("USING btree (deck_id, due)")


@pytest.mark.parametrize(
    "query",
    [
        "SELECT * FROM cards WHERE deck_id = :deck_id AND due <= :now ORDER BY due, id LIMIT 10",
        "SELECT * FROM cards WHERE deck_id = :deck_id",
    ],
    ids=["due cards", "cards of a deck"],
)
async def test_the_queries_by_deck_use_the_index(session, query: str) -> None:
    """The planner reaches the cards of a deck through the index, for both queries.

    A table with a few rows is read in full, whatever the indexes are, so the test forbids a
    sequential scan for the transaction. The planner then uses an index only if one can serve
    the query. ``SET LOCAL`` ends with the transaction of the test.
    """
    deck = await make_deck(session)
    await session.execute(text("SET LOCAL enable_seqscan = off"))

    result = await session.execute(text(f"EXPLAIN {query}"), {"deck_id": deck.id, "now": NOW})
    plan = "\n".join(row[0] for row in result.all())

    assert "ix_cards_deck_id_due" in plan
