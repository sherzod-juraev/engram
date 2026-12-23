"""Expose the cards of the current user as HTTP endpoints.

Every endpoint needs a bearer token. The owner of a card is the owner of its deck, and the owner
is always the user of the token. A card or a deck of another user gives the same 404 as a card or
a deck that does not exist.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.database import get_session
from engram.core.pagination import Page, PageParams, get_page_params
from engram.features.cards.models import Card
from engram.features.cards.schemas import CardCreate, CardRead, CardUpdate
from engram.features.cards.service import (
    create_card,
    delete_card,
    get_card,
    list_cards,
    list_due_cards,
    update_card,
)
from engram.features.users.dependencies import get_current_user_id

router = APIRouter(tags=["cards"])

_SessionDep = Annotated[AsyncSession, Depends(get_session)]
_OwnerDep = Annotated[UUID, Depends(get_current_user_id)]
_PageDep = Annotated[PageParams, Depends(get_page_params)]

_DECK_NOT_FOUND = "The deck was not found"
_CARD_NOT_FOUND = "The card was not found"

# The size of one batch of due cards. A client that sends no limit gets the default, and the
# maximum keeps one request small. A card that is graded is no longer due, so the next request
# returns the next batch, and the endpoint needs no offset.
_DUE_DEFAULT_LIMIT = 10
_DUE_MAX_LIMIT = 20


async def _get_owned_card(card_id: UUID, owner_id: _OwnerDep, session: _SessionDep) -> Card:
    """Find the card of the path whose deck belongs to the current user.

    The dependency is the only place that turns a missing card into 404, and it gives the same
    answer for a card of another user, so the answer does not tell whether the id exists.

    Parameters
    ----------
    card_id : UUID
        The id of the card, from the path.
    owner_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    Card
        The card of the current user.

    Raises
    ------
    HTTPException
        With status 404 if the user has no card with this id.
    """
    card = await get_card(session, owner_id, card_id)
    if card is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=_CARD_NOT_FOUND)
    return card


_OwnedCardDep = Annotated[Card, Depends(_get_owned_card)]


@router.post("/decks/{deck_id}/cards", status_code=status.HTTP_201_CREATED, response_model=CardRead)
async def create(
    deck_id: UUID, data: CardCreate, owner_id: _OwnerDep, session: _SessionDep
) -> Card:
    """Create a card in a deck of the current user.

    Parameters
    ----------
    deck_id : UUID
        The id of the deck, from the path.
    data : CardCreate
        The front and the back of the new card.
    owner_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    Card
        The new card, shown as ``CardRead``. It is due at once.

    Raises
    ------
    HTTPException
        With status 404 if the user has no deck with this id.
    """
    card = await create_card(session, owner_id, deck_id, data.front, data.back)
    if card is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=_DECK_NOT_FOUND)
    return card


@router.get("/decks/{deck_id}/cards", response_model=Page[CardRead])
async def read_all(
    deck_id: UUID, owner_id: _OwnerDep, session: _SessionDep, params: _PageDep
) -> Page[CardRead]:
    """List one page of the cards of a deck of the current user, the newest first.

    Parameters
    ----------
    deck_id : UUID
        The id of the deck, from the path.
    owner_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.
    params : PageParams
        The page and its size, from the query string.

    Returns
    -------
    Page[CardRead]
        The cards of the page, shown as ``CardRead``, with the numbers of the whole list. The
        items are empty after the last page, or if the deck has no card.

    Raises
    ------
    HTTPException
        With status 404 if the user has no deck with this id.
    """
    result = await list_cards(session, owner_id, deck_id, params)
    if result is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=_DECK_NOT_FOUND)
    cards, total = result
    return Page[CardRead].create([CardRead.model_validate(card) for card in cards], total, params)


@router.get("/decks/{deck_id}/cards/due", response_model=list[CardRead])
async def read_due(
    deck_id: UUID,
    owner_id: _OwnerDep,
    session: _SessionDep,
    limit: Annotated[int, Query(ge=1, le=_DUE_MAX_LIMIT)] = _DUE_DEFAULT_LIMIT,
) -> Sequence[Card]:
    """List the cards of a deck that are due for a review, the most overdue first.

    The server clock decides which cards are due, and the client cannot send it.

    Parameters
    ----------
    deck_id : UUID
        The id of the deck, from the path.
    owner_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.
    limit : int
        The largest number of cards to return, from 1 to 20. The default is 10.

    Returns
    -------
    Sequence[Card]
        The due cards, shown as ``CardRead``, the oldest due date first. The list is empty if no
        card is due.

    Raises
    ------
    HTTPException
        With status 404 if the user has no deck with this id.
    """
    cards = await list_due_cards(session, owner_id, deck_id, limit=limit)
    if cards is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=_DECK_NOT_FOUND)
    return cards


@router.get("/cards/{card_id}", response_model=CardRead)
async def read_one(card: _OwnedCardDep) -> Card:
    """Return one card of the current user.

    Parameters
    ----------
    card : Card
        The card of the path, supplied by ``_get_owned_card``.

    Returns
    -------
    Card
        The card, shown as ``CardRead``.
    """
    return card


@router.patch("/cards/{card_id}", response_model=CardRead)
async def update(data: CardUpdate, card: _OwnedCardDep, session: _SessionDep) -> Card:
    """Change the front or the back of a card of the current user.

    Parameters
    ----------
    data : CardUpdate
        The fields to change. A field that is missing or null stays as it is.
    card : Card
        The card of the path, supplied by ``_get_owned_card``.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    Card
        The changed card, shown as ``CardRead``.
    """
    return await update_card(session, card, front=data.front, back=data.back)


@router.delete("/cards/{card_id}", status_code=status.HTTP_204_NO_CONTENT)
async def remove(card: _OwnedCardDep, session: _SessionDep) -> None:
    """Delete a card of the current user. Its deck stays.

    Parameters
    ----------
    card : Card
        The card of the path, supplied by ``_get_owned_card``.
    session : AsyncSession
        The database session of the request.
    """
    await delete_card(session, card)
