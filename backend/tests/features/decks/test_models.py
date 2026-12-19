"""Test the rules that the database enforces for the table ``decks``."""

from __future__ import annotations

import uuid
from datetime import datetime

import pytest
from sqlalchemy import delete, select
from sqlalchemy.exc import IntegrityError

from engram.features.decks.models import Deck
from engram.features.users.models import User
from tests.helpers import new_email

pytestmark = pytest.mark.anyio


async def make_user(session) -> User:
    """Insert a user, who can own decks."""
    user = User(email=new_email(), password_hash="hash")
    session.add(user)
    await session.flush()
    return user


async def test_id_created_at_and_description_are_set(session) -> None:
    """Python sets the id, and the database sets the time and the empty description."""
    owner = await make_user(session)
    deck = Deck(owner_id=owner.id, title="English")
    session.add(deck)
    await session.flush()
    await session.refresh(deck)

    assert isinstance(deck.id, uuid.UUID)
    assert isinstance(deck.created_at, datetime)
    assert deck.created_at.tzinfo is not None
    assert deck.description == ""


async def test_duplicate_title_of_one_owner_is_refused(session) -> None:
    """The unique constraint refuses a second deck with the same title for one owner."""
    owner = await make_user(session)
    session.add(Deck(owner_id=owner.id, title="English"))
    await session.flush()

    session.add(Deck(owner_id=owner.id, title="English"))
    with pytest.raises(IntegrityError, match="uq_decks_owner_id_title"):
        await session.flush()


async def test_two_owners_may_use_the_same_title(session) -> None:
    """The title is unique for one owner only, so two users can both have ``English``."""
    first = await make_user(session)
    second = await make_user(session)
    session.add_all(
        [Deck(owner_id=first.id, title="English"), Deck(owner_id=second.id, title="English")]
    )

    await session.flush()


async def test_titles_that_differ_in_case_are_different(session) -> None:
    """The comparison is exact, so ``Python`` and ``python`` can live side by side."""
    owner = await make_user(session)
    session.add_all(
        [Deck(owner_id=owner.id, title="Python"), Deck(owner_id=owner.id, title="python")]
    )

    await session.flush()


async def test_empty_title_is_refused(session) -> None:
    """The check constraint refuses an empty title."""
    owner = await make_user(session)
    session.add(Deck(owner_id=owner.id, title=""))

    with pytest.raises(IntegrityError, match="ck_decks_title_not_empty"):
        await session.flush()


async def test_unknown_owner_is_refused(session) -> None:
    """The foreign key refuses a deck whose owner does not exist."""
    session.add(Deck(owner_id=uuid.uuid4(), title="English"))

    with pytest.raises(IntegrityError, match="fk_decks_owner_id_users"):
        await session.flush()


async def test_deleting_a_user_deletes_the_decks_of_that_user_only(session) -> None:
    """The database cascades the delete, and the decks of other users stay."""
    removed = await make_user(session)
    kept = await make_user(session)
    session.add_all(
        [Deck(owner_id=removed.id, title="English"), Deck(owner_id=kept.id, title="English")]
    )
    await session.flush()
    kept_id = kept.id

    await session.execute(delete(User).where(User.id == removed.id))

    owners = (await session.execute(select(Deck.owner_id))).scalars().all()
    assert kept_id in owners
    assert removed.id not in owners
