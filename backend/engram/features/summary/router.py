"""Expose the summaries of the decks of the current user as HTTP endpoints.

Every endpoint needs a bearer token, and the owner of the decks is always the user of the token.
The paths start with ``/summary``, so they never meet ``/decks/{deck_id}``, which would read a
word such as ``summary`` as the id of a deck.
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.database import get_session
from engram.core.pagination import Page, PageParams, get_page_params
from engram.features.summary.schemas import DeckSummaryRead, DueSummaryRead
from engram.features.summary.service import count_due, list_deck_summaries
from engram.features.users.dependencies import get_current_user_id

router = APIRouter(prefix="/summary", tags=["summary"])

_SessionDep = Annotated[AsyncSession, Depends(get_session)]
_OwnerDep = Annotated[UUID, Depends(get_current_user_id)]
_PageDep = Annotated[PageParams, Depends(get_page_params)]


@router.get("/decks", response_model=Page[DeckSummaryRead])
async def read_decks(
    owner_id: _OwnerDep,
    session: _SessionDep,
    params: _PageDep,
    due_only: Annotated[bool, Query()] = False,
) -> Page[DeckSummaryRead]:
    """List one page of the decks of the current user with the number of their cards.

    The decks are the newest first. The page has the same decks in the same order as the same
    page of ``GET /decks``, with the same ``total``. Each deck also has ``card_count``, the number
    of its cards, and ``due_count``, the number of its cards that are due now. The server clock
    decides which cards are due, and the client cannot send it.

    Parameters
    ----------
    owner_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.
    params : PageParams
        The page and its size, from the query string.
    due_only : bool, optional
        From the query string. When true, only the decks with a due card are listed, and
        ``total`` counts only these decks.

    Returns
    -------
    Page[DeckSummaryRead]
        The decks of the page, shown as ``DeckSummaryRead``, with the numbers of the whole list.
        The items are empty after the last page, or if the user has no deck.
    """
    summaries, total = await list_deck_summaries(session, owner_id, params, due_only=due_only)
    items = [DeckSummaryRead.model_validate(summary) for summary in summaries]
    return Page[DeckSummaryRead].create(items, total, params)


@router.get("/due", response_model=DueSummaryRead)
async def read_due(owner_id: _OwnerDep, session: _SessionDep) -> DueSummaryRead:
    """Count the due cards of the current user over all the decks.

    Parameters
    ----------
    owner_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    DueSummaryRead
        ``due_count``, the number of cards that are due now, and ``deck_count``, the number of
        decks that hold them.
    """
    return DueSummaryRead.model_validate(await count_due(session, owner_id))
