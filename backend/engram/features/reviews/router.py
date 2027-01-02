"""Expose the reviews of the current user as HTTP endpoints.

The endpoint needs a bearer token. The owner of a card is the owner of its deck, and the owner is
always the user of the token. A card of another user gives the same 404 as a card that does not
exist.
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.database import get_session
from engram.features.cards.models import Card
from engram.features.cards.schemas import CardRead
from engram.features.reviews.schemas import ReviewCreate
from engram.features.reviews.service import CardNotDueError, review_card
from engram.features.users.dependencies import get_current_user_id

router = APIRouter(tags=["reviews"])

_SessionDep = Annotated[AsyncSession, Depends(get_session)]
_OwnerDep = Annotated[UUID, Depends(get_current_user_id)]

_CARD_NOT_FOUND = "The card was not found"
_CARD_NOT_DUE = "The card is not due yet"


@router.post(
    "/cards/{card_id}/reviews", status_code=status.HTTP_201_CREATED, response_model=CardRead
)
async def create(
    card_id: UUID, data: ReviewCreate, owner_id: _OwnerDep, session: _SessionDep
) -> Card:
    """Review a card of the current user.

    The server clock decides the moment of the review, and the server computes the new state of
    the card. The client sends only the grade.

    Parameters
    ----------
    card_id : UUID
        The id of the card, from the path.
    data : ReviewCreate
        The grade of the review.
    owner_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    Card
        The card with its new state, shown as ``CardRead``.

    Raises
    ------
    HTTPException
        With status 404 if the user has no card with this id, and with status 409 if the card is
        not due yet.
    """
    try:
        card = await review_card(session, owner_id, card_id, data.to_grade())
    except CardNotDueError as error:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail=_CARD_NOT_DUE) from error
    if card is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=_CARD_NOT_FOUND)
    return card
