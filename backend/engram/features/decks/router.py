"""Expose the decks of the current user as HTTP endpoints.

Every endpoint needs a bearer token, and the owner of a deck is always the user of the token.
The router never reads an owner from the body of a request.
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.database import get_session
from engram.core.pagination import Page, PageParams, get_page_params
from engram.features.decks.models import Deck
from engram.features.decks.schemas import DeckCreate, DeckRead, DeckUpdate
from engram.features.decks.service import (
    DeckTitleAlreadyExistsError,
    create_deck,
    delete_deck,
    get_deck,
    list_decks,
    update_deck,
)
from engram.features.users.dependencies import get_current_user_id

router = APIRouter(prefix="/decks", tags=["decks"])

_SessionDep = Annotated[AsyncSession, Depends(get_session)]
_OwnerDep = Annotated[UUID, Depends(get_current_user_id)]
_PageDep = Annotated[PageParams, Depends(get_page_params)]

_TITLE_TAKEN = "A deck with this title already exists"


async def _get_owned_deck(deck_id: UUID, owner_id: _OwnerDep, session: _SessionDep) -> Deck:
    """Find the deck of the path that belongs to the current user.

    The dependency is the only place that turns a missing deck into 404, and it gives the same
    answer for a deck of another user, so the answer does not tell whether the id exists.

    Parameters
    ----------
    deck_id : UUID
        The id of the deck, from the path.
    owner_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    Deck
        The deck of the current user.

    Raises
    ------
    HTTPException
        With status 404 if the user has no deck with this id.
    """
    deck = await get_deck(session, owner_id, deck_id)
    if deck is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="The deck was not found")
    return deck


_OwnedDeckDep = Annotated[Deck, Depends(_get_owned_deck)]


@router.post("", status_code=status.HTTP_201_CREATED, response_model=DeckRead)
async def create(data: DeckCreate, owner_id: _OwnerDep, session: _SessionDep) -> Deck:
    """Create a deck for the current user.

    Parameters
    ----------
    data : DeckCreate
        The title and the description of the new deck.
    owner_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    Deck
        The new deck, shown as ``DeckRead``.

    Raises
    ------
    HTTPException
        With status 409 if the user already has a deck with this title.
    """
    try:
        return await create_deck(session, owner_id, data.title, data.description)
    except DeckTitleAlreadyExistsError as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=_TITLE_TAKEN) from error


@router.get("", response_model=Page[DeckRead])
async def read_all(owner_id: _OwnerDep, session: _SessionDep, params: _PageDep) -> Page[DeckRead]:
    """List one page of the decks of the current user, the newest first.

    Parameters
    ----------
    owner_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.
    params : PageParams
        The page and its size, from the query string.

    Returns
    -------
    Page[DeckRead]
        The decks of the page, shown as ``DeckRead``, with the numbers of the whole list. The
        items are empty after the last page, or if the user has no deck.
    """
    decks, total = await list_decks(session, owner_id, params)
    return Page[DeckRead].create([DeckRead.model_validate(deck) for deck in decks], total, params)


@router.get("/{deck_id}", response_model=DeckRead)
async def read_one(deck: _OwnedDeckDep) -> Deck:
    """Return one deck of the current user.

    Parameters
    ----------
    deck : Deck
        The deck of the path, supplied by ``_get_owned_deck``.

    Returns
    -------
    Deck
        The deck, shown as ``DeckRead``.
    """
    return deck


@router.patch("/{deck_id}", response_model=DeckRead)
async def update(data: DeckUpdate, deck: _OwnedDeckDep, session: _SessionDep) -> Deck:
    """Change the title or the description of a deck of the current user.

    Parameters
    ----------
    data : DeckUpdate
        The fields to change. A field that is missing or null stays as it is.
    deck : Deck
        The deck of the path, supplied by ``_get_owned_deck``.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    Deck
        The changed deck, shown as ``DeckRead``.

    Raises
    ------
    HTTPException
        With status 409 if the user already has another deck with the new title.
    """
    try:
        return await update_deck(session, deck, title=data.title, description=data.description)
    except DeckTitleAlreadyExistsError as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=_TITLE_TAKEN) from error


@router.delete("/{deck_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove(deck: _OwnedDeckDep, session: _SessionDep) -> None:
    """Delete a deck of the current user.

    The request deletes at once. The frontend must ask the user to confirm before it sends it.

    Parameters
    ----------
    deck : Deck
        The deck of the path, supplied by ``_get_owned_deck``.
    session : AsyncSession
        The database session of the request.
    """
    await delete_deck(session, deck)
