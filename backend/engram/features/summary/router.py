"""Expose the summaries of the decks of the current user as HTTP endpoints.

Every endpoint needs a bearer token, and the owner of the decks is always the user of the token.
The paths start with ``/summary``, so they never meet ``/decks/{deck_id}``, which would read a
word such as ``summary`` as the id of a deck.
"""

from __future__ import annotations

from collections.abc import Sequence
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.database import get_session
from engram.core.dependencies import get_current_user_id
from engram.features.summary.schemas import DeckSummaryRead
from engram.features.summary.service import DeckSummary, list_deck_summaries

router = APIRouter(prefix="/summary", tags=["summary"])

_SessionDep = Annotated[AsyncSession, Depends(get_session)]
_OwnerDep = Annotated[UUID, Depends(get_current_user_id)]


@router.get("/decks", response_model=list[DeckSummaryRead])
async def read_decks(owner_id: _OwnerDep, session: _SessionDep) -> Sequence[DeckSummary]:
    """List the decks of the current user with the number of their cards, the newest first.

    The list has the same decks in the same order as ``GET /decks``. Each deck also has
    ``card_count``, the number of its cards, and ``due_count``, the number of its cards that are
    due now. The server clock decides which cards are due, and the client cannot send it.

    Parameters
    ----------
    owner_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    Sequence[DeckSummary]
        The decks, shown as ``DeckSummaryRead``. The list is empty if the user has no deck.
    """
    return await list_deck_summaries(session, owner_id)
