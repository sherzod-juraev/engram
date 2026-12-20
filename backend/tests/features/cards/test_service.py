"""Test the service functions of the cards feature against a real database."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest

from engram.features.cards.models import Card
from engram.features.cards.service import (
    create_card,
    delete_card,
    get_card,
    list_cards,
    update_card,
)
from engram.features.decks.service import create_deck, get_deck
from engram.features.users.models import User
from tests.helpers import new_email

pytestmark = pytest.mark.anyio

NOW = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)


async def make_user(session) -> uuid.UUID:
    """Insert a user and return its id."""
    user = User(email=new_email(), password_hash="hash")
    session.add(user)
    await session.flush()
    return user.id


async def make_deck(session, owner_id: uuid.UUID, title: str = "English") -> uuid.UUID:
    """Create a deck through the service of decks and return its id."""
    return (await create_deck(session, owner_id, title, "")).id


async def add_card(session, deck_id: uuid.UUID, front: str, created_at: datetime) -> Card:
    """Insert a card with the given time of creation.

    The tests run in one transaction, in which ``now()`` does not change, so a test of the order
    sets the time itself.
    """
    card = Card(
        deck_id=deck_id,
        front=front,
        back="back",
        ease_factor=2.5,
        interval_days=0,
        repetitions=0,
        due=NOW,
        created_at=created_at,
    )
    session.add(card)
    await session.flush()
    return card


async def test_create_card_starts_in_the_initial_state_and_is_due_at_once(session) -> None:
    """The state is the one of a new card: ease 2.5, no interval, no repetitions, due now."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)

    card = await create_card(session, owner_id, deck_id, "cat", "mushuk", now=NOW)

    assert card is not None
    assert (card.deck_id, card.front, card.back) == (deck_id, "cat", "mushuk")
    assert (card.ease_factor, card.interval_days, card.repetitions) == (2.5, 0, 0)
    assert card.due == NOW
    assert card.created_at.tzinfo is not None


async def test_create_card_uses_the_current_time_by_default(session) -> None:
    """Without ``now`` the card is due at the moment of the call, in UTC."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)

    card = await create_card(session, owner_id, deck_id, "cat", "mushuk")

    assert card is not None
    assert card.due.utcoffset() == timedelta(0)
    assert abs(card.due - datetime.now(UTC)) < timedelta(minutes=1)


async def test_create_card_refuses_a_deck_of_another_user_and_stores_nothing(session) -> None:
    """The result is ``None`` for a foreign deck and for an unknown deck, and no card appears."""
    owner_id = await make_user(session)
    other_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)

    assert await create_card(session, other_id, deck_id, "cat", "mushuk") is None
    assert await create_card(session, owner_id, uuid.uuid4(), "cat", "mushuk") is None
    assert await list_cards(session, owner_id, deck_id) == []


async def test_list_cards_gives_the_cards_of_the_deck_newest_first(session) -> None:
    """The list has only the cards of the deck, in the order of ``created_at``, newest first."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id, "first")
    other_deck_id = await make_deck(session, owner_id, "second")
    for day, front in [(1, "old"), (3, "newest"), (2, "middle")]:
        await add_card(session, deck_id, front, datetime(2026, 1, day, tzinfo=UTC))
    await add_card(session, other_deck_id, "foreign", datetime(2026, 1, 9, tzinfo=UTC))

    cards = await list_cards(session, owner_id, deck_id)

    assert cards is not None
    assert [card.front for card in cards] == ["newest", "middle", "old"]


async def test_an_empty_deck_is_not_the_same_as_a_missing_deck(session) -> None:
    """A deck with no card gives an empty list, and a deck that is not the user's gives ``None``."""
    owner_id = await make_user(session)
    other_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)

    assert await list_cards(session, owner_id, deck_id) == []
    assert await list_cards(session, other_id, deck_id) is None
    assert await list_cards(session, owner_id, uuid.uuid4()) is None


async def test_get_card_finds_only_a_card_of_the_owner(session) -> None:
    """A card of another user and an unknown id both give ``None``."""
    owner_id = await make_user(session)
    other_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    card = await create_card(session, owner_id, deck_id, "cat", "mushuk")
    assert card is not None

    assert await get_card(session, owner_id, card.id) is card
    assert await get_card(session, other_id, card.id) is None
    assert await get_card(session, owner_id, uuid.uuid4()) is None


async def test_update_card_changes_only_the_given_text_and_not_the_state(session) -> None:
    """``None`` leaves a side as it is, and the scheduling state never changes."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    card = await create_card(session, owner_id, deck_id, "cat", "mushuk", now=NOW)
    assert card is not None

    await update_card(session, card, back="pishak")
    assert (card.front, card.back) == ("cat", "pishak")

    await update_card(session, card, front="kitten")
    assert (card.front, card.back) == ("kitten", "pishak")
    assert (card.ease_factor, card.interval_days, card.repetitions, card.due) == (2.5, 0, 0, NOW)


async def test_delete_card_removes_the_card_and_keeps_the_deck(session) -> None:
    """After the delete the card cannot be found, and its deck is still there."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    card = await create_card(session, owner_id, deck_id, "cat", "mushuk")
    assert card is not None
    card_id = card.id

    await delete_card(session, card)

    assert await get_card(session, owner_id, card_id) is None
    assert await get_deck(session, owner_id, deck_id) is not None
