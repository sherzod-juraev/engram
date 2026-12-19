"""Create, find, change and delete the decks of a user.

The functions work with an ``AsyncSession`` and know nothing about HTTP. Every function that
reads a deck takes the id of the owner and filters by it, so a deck of another user is the same
as a deck that does not exist. ``get_session`` never commits, so a function that changes data
calls ``session.commit()`` itself.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from engram.features.decks.models import Deck

if TYPE_CHECKING:
    from collections.abc import Sequence
    from uuid import UUID

    from sqlalchemy.ext.asyncio import AsyncSession

# The name that the naming convention of Base gives to the unique constraint of the model.
_TITLE_CONSTRAINT = "uq_decks_owner_id_title"


class DeckTitleAlreadyExistsError(Exception):
    """The user already has a deck with the same title."""


async def _commit(session: AsyncSession) -> None:
    """Commit, and turn the violation of the unique title into ``DeckTitleAlreadyExistsError``.

    Another violation, for example of a foreign key, is not a problem of the title. It is raised
    again, so it is not reported as something that it is not.

    Parameters
    ----------
    session : AsyncSession
        The session to commit.

    Raises
    ------
    DeckTitleAlreadyExistsError
        If the commit violates the unique constraint of the owner and the title. The session is
        rolled back and can be used again.
    IntegrityError
        If the commit violates any other constraint. The session is rolled back first.
    """
    try:
        await session.commit()
    except IntegrityError as error:
        await session.rollback()
        driver_error = getattr(error.orig, "__cause__", None)
        if getattr(driver_error, "constraint_name", None) == _TITLE_CONSTRAINT:
            raise DeckTitleAlreadyExistsError from error
        raise


async def create_deck(session: AsyncSession, owner_id: UUID, title: str, description: str) -> Deck:
    """Create a deck for a user and commit.

    The function does not check first whether the title is free. It inserts the row and lets the
    unique constraint decide, as the registration does with the email.

    Parameters
    ----------
    session : AsyncSession
        The session in which the deck is added and committed.
    owner_id : UUID
        The id of the user who owns the deck.
    title : str
        The name of the deck.
    description : str
        The text about the deck.

    Returns
    -------
    Deck
        The stored deck.

    Raises
    ------
    DeckTitleAlreadyExistsError
        If the user already has a deck with this title.
    """
    deck = Deck(owner_id=owner_id, title=title, description=description)
    session.add(deck)
    await _commit(session)
    return deck


async def list_decks(session: AsyncSession, owner_id: UUID) -> Sequence[Deck]:
    """List the decks of a user, the newest first.

    Parameters
    ----------
    session : AsyncSession
        The session in which the decks are read.
    owner_id : UUID
        The id of the user who owns the decks.

    Returns
    -------
    Sequence[Deck]
        The decks of the user, from the newest to the oldest. The list is empty if the user has
        no deck.
    """
    result = await session.scalars(
        select(Deck).where(Deck.owner_id == owner_id).order_by(Deck.created_at.desc(), Deck.id)
    )
    return result.all()


async def get_deck(session: AsyncSession, owner_id: UUID, deck_id: UUID) -> Deck | None:
    """Find a deck of a user by id.

    Parameters
    ----------
    session : AsyncSession
        The session in which the deck is read.
    owner_id : UUID
        The id of the user who must own the deck.
    deck_id : UUID
        The id of the deck.

    Returns
    -------
    Deck | None
        The deck, or ``None`` if no deck has this id or if it belongs to another user.
    """
    return await session.scalar(select(Deck).where(Deck.id == deck_id, Deck.owner_id == owner_id))


async def update_deck(
    session: AsyncSession, deck: Deck, *, title: str | None = None, description: str | None = None
) -> Deck:
    """Change the title or the description of a deck and commit.

    Parameters
    ----------
    session : AsyncSession
        The session in which the deck is changed and committed.
    deck : Deck
        The deck to change. The caller has already checked that the user owns it.
    title : str | None
        The new title. ``None`` leaves the title as it is.
    description : str | None
        The new description. ``None`` leaves the description as it is.

    Returns
    -------
    Deck
        The changed deck.

    Raises
    ------
    DeckTitleAlreadyExistsError
        If the user already has another deck with the new title.
    """
    if title is not None:
        deck.title = title
    if description is not None:
        deck.description = description
    await _commit(session)
    return deck


async def delete_deck(session: AsyncSession, deck: Deck) -> None:
    """Delete a deck and commit.

    Parameters
    ----------
    session : AsyncSession
        The session in which the deck is deleted and committed.
    deck : Deck
        The deck to delete. The caller has already checked that the user owns it.
    """
    await session.delete(deck)
    await session.commit()
