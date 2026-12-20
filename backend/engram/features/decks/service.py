"""Create, find, change and delete the decks of a user.

The functions work with an ``AsyncSession`` and know nothing about HTTP. Every function that
reads a deck takes the id of the owner and filters by it, so a deck of another user is the same
as a deck that does not exist. ``get_session`` never commits, so a function that changes data
calls ``session.commit()`` itself.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from engram.features.decks.models import Deck

if TYPE_CHECKING:
    from collections.abc import Sequence
    from uuid import UUID

    from sqlalchemy.ext.asyncio import AsyncSession

    from engram.core.pagination import PageParams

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


async def count_decks(session: AsyncSession, owner_id: UUID) -> int:
    """Count the decks of a user.

    Parameters
    ----------
    session : AsyncSession
        The session in which the decks are counted.
    owner_id : UUID
        The id of the user who owns the decks.

    Returns
    -------
    int
        The number of decks of the user, which is 0 if the user has no deck.
    """
    result = await session.execute(
        select(func.count()).select_from(Deck).where(Deck.owner_id == owner_id)
    )
    return result.scalar_one()


async def list_decks(
    session: AsyncSession, owner_id: UUID, params: PageParams
) -> tuple[Sequence[Deck], int]:
    """List one page of the decks of a user, the newest first.

    The order is ``created_at`` from the newest, and then ``id``. The second key matters: without
    it, two decks with the same time could change places between two requests, and a deck would
    appear on two pages or on none.

    Parameters
    ----------
    session : AsyncSession
        The session in which the decks are read.
    owner_id : UUID
        The id of the user who owns the decks.
    params : PageParams
        The page that is asked for.

    Returns
    -------
    tuple[Sequence[Deck], int]
        The decks of the page, from the newest to the oldest, and the number of all the decks of
        the user. The decks are empty after the last page, or if the user has no deck.
    """
    result = await session.scalars(
        select(Deck)
        .where(Deck.owner_id == owner_id)
        .order_by(Deck.created_at.desc(), Deck.id)
        .limit(params.limit)
        .offset(params.offset)
    )
    return result.all(), await count_decks(session, owner_id)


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
