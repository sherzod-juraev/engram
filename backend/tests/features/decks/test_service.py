"""Test the service functions of the decks feature against a real database."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime

import pytest
from sqlalchemy.exc import IntegrityError

from engram.features.decks.models import Deck
from engram.features.decks.service import (
    DeckTitleAlreadyExistsError,
    create_deck,
    delete_deck,
    get_deck,
    list_decks,
    update_deck,
)
from engram.features.users.models import User
from tests.helpers import new_email

pytestmark = pytest.mark.anyio


async def make_user(session) -> uuid.UUID:
    """Insert a user and return its id."""
    user = User(email=new_email(), password_hash="hash")
    session.add(user)
    await session.flush()
    return user.id


async def test_create_deck_stores_the_owner_and_sets_the_fields(session) -> None:
    """The deck has the owner, the given text, an id and a time of creation."""
    owner_id = await make_user(session)

    deck = await create_deck(session, owner_id, "English", "Words")

    assert deck.owner_id == owner_id
    assert (deck.title, deck.description) == ("English", "Words")
    assert isinstance(deck.id, uuid.UUID)
    assert deck.created_at.tzinfo is not None


async def test_create_deck_refuses_a_second_title_and_keeps_the_session_usable(session) -> None:
    """The error is ``DeckTitleAlreadyExistsError``, and the session works after the rollback."""
    owner_id = await make_user(session)
    await create_deck(session, owner_id, "English", "")

    with pytest.raises(DeckTitleAlreadyExistsError):
        await create_deck(session, owner_id, "English", "")

    other = await create_deck(session, owner_id, "French", "")
    assert other.title == "French"


async def test_create_deck_allows_the_same_title_for_another_owner(session) -> None:
    """Two users may both have a deck with the same title."""
    first = await make_user(session)
    second = await make_user(session)
    await create_deck(session, first, "English", "")

    deck = await create_deck(session, second, "English", "")

    assert deck.owner_id == second


async def test_create_deck_does_not_report_another_violation_as_a_taken_title(session) -> None:
    """An unknown owner breaks the foreign key. That is not a problem of the title."""
    with pytest.raises(IntegrityError, match="fk_decks_owner_id_users") as error:
        await create_deck(session, uuid.uuid4(), "English", "")

    assert not isinstance(error.value, DeckTitleAlreadyExistsError)


async def test_list_decks_gives_the_decks_of_the_owner_newest_first(session) -> None:
    """The list has only the decks of the owner, in the order of ``created_at``, newest first.

    The tests run in one transaction, in which ``now()`` does not change, so the test sets the
    time of creation itself.
    """
    owner_id = await make_user(session)
    other_id = await make_user(session)
    for day, title in [(1, "old"), (3, "newest"), (2, "middle")]:
        created_at = datetime(2026, 1, day, tzinfo=UTC)
        session.add(Deck(owner_id=owner_id, title=title, created_at=created_at))
    session.add(Deck(owner_id=other_id, title="foreign"))
    await session.flush()

    decks = await list_decks(session, owner_id)

    assert [deck.title for deck in decks] == ["newest", "middle", "old"]


async def test_list_decks_is_empty_for_a_user_without_decks(session) -> None:
    """A user with no deck gets an empty list."""
    assert await list_decks(session, await make_user(session)) == []


async def test_get_deck_finds_only_a_deck_of_the_owner(session) -> None:
    """The deck of another user and an unknown id both give ``None``."""
    owner_id = await make_user(session)
    other_id = await make_user(session)
    deck = await create_deck(session, owner_id, "English", "")

    assert await get_deck(session, owner_id, deck.id) is deck
    assert await get_deck(session, other_id, deck.id) is None
    assert await get_deck(session, owner_id, uuid.uuid4()) is None


async def test_update_deck_changes_only_the_given_fields(session) -> None:
    """``None`` leaves a field as it is."""
    owner_id = await make_user(session)
    deck = await create_deck(session, owner_id, "English", "Words")

    await update_deck(session, deck, description="Phrases")
    assert (deck.title, deck.description) == ("English", "Phrases")

    await update_deck(session, deck, title="Grammar")
    assert (deck.title, deck.description) == ("Grammar", "Phrases")


async def test_update_deck_refuses_the_title_of_another_deck(session) -> None:
    """A rename to a title that the owner already uses gives the same error as a creation."""
    owner_id = await make_user(session)
    await create_deck(session, owner_id, "French", "")
    deck = await create_deck(session, owner_id, "English", "")
    deck_id = deck.id

    with pytest.raises(DeckTitleAlreadyExistsError):
        await update_deck(session, deck, title="French")

    # The rollback expired the object, so the test reads the deck again.
    reloaded = await get_deck(session, owner_id, deck_id)
    assert reloaded is not None
    assert reloaded.title == "English"


async def test_update_deck_accepts_its_own_title(session) -> None:
    """Sending the title that the deck already has is not a conflict."""
    owner_id = await make_user(session)
    deck = await create_deck(session, owner_id, "English", "")

    updated = await update_deck(session, deck, title="English")

    assert updated.title == "English"


async def test_delete_deck_removes_the_deck(session) -> None:
    """After the delete the deck cannot be found, and the title is free again."""
    owner_id = await make_user(session)
    deck = await create_deck(session, owner_id, "English", "")
    deck_id = deck.id

    await delete_deck(session, deck)

    assert await get_deck(session, owner_id, deck_id) is None
    await create_deck(session, owner_id, "English", "")
