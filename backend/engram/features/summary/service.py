"""Count the cards of the decks of a user, and the cards that are due.

The functions work with an ``AsyncSession`` and know nothing about HTTP. They read from the tables
of ``decks`` and ``cards`` and never write.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import func, select

from engram.features.cards.models import Card
from engram.features.decks.models import Deck
from engram.features.decks.service import count_decks

if TYPE_CHECKING:
    from collections.abc import Sequence
    from uuid import UUID

    from sqlalchemy.ext.asyncio import AsyncSession

    from engram.core.pagination import PageParams


@dataclass(frozen=True)
class DeckSummary:
    """A deck of a user with the numbers of its cards.

    The first four fields are the columns of the model ``Deck``, with the same names, so a schema
    can read this object by attribute.

    Attributes
    ----------
    id : UUID
        The id of the deck.
    title : str
        The name of the deck.
    description : str
        The text about the deck.
    created_at : datetime
        The moment of the creation, with time zone.
    card_count : int
        The number of cards in the deck.
    due_count : int
        The number of cards of the deck that are due.
    """

    id: UUID
    title: str
    description: str
    created_at: datetime
    card_count: int
    due_count: int


@dataclass(frozen=True)
class DueTotals:
    """The numbers of the due cards of a user over all the decks.

    Attributes
    ----------
    due_count : int
        The number of cards that are due.
    deck_count : int
        The number of decks that have at least one due card.
    """

    due_count: int
    deck_count: int


async def count_due(
    session: AsyncSession, owner_id: UUID, *, now: datetime | None = None
) -> DueTotals:
    """Count the due cards of a user and the decks that hold them.

    One query gives both numbers. The cards are joined to their decks, because the owner is a
    column of the deck. A card is due when its due date is not after ``now``.

    Parameters
    ----------
    session : AsyncSession
        The session in which the cards are counted.
    owner_id : UUID
        The id of the user who owns the decks.
    now : datetime, optional
        The moment that decides which cards are due, which must be timezone-aware. The default is
        the current time.

    Returns
    -------
    DueTotals
        The number of due cards and the number of decks with a due card. Both are 0 if nothing is
        due.
    """
    moment = now or datetime.now(UTC)
    row = (
        await session.execute(
            select(
                func.count(Card.id).label("due_count"),
                func.count(Card.deck_id.distinct()).label("deck_count"),
            )
            .join(Deck, Card.deck_id == Deck.id)
            .where(Deck.owner_id == owner_id, Card.due <= moment)
        )
    ).one()
    return DueTotals(due_count=row.due_count, deck_count=row.deck_count)


async def list_deck_summaries(
    session: AsyncSession,
    owner_id: UUID,
    params: PageParams,
    *,
    due_only: bool = False,
    now: datetime | None = None,
) -> tuple[Sequence[DeckSummary], int]:
    """List the decks of a user with the number of their cards and of their due cards.

    One query gives the whole list, however many decks there are. The decks are joined to their
    cards with a left join, so a deck without cards is kept and gets zeros. An inner join would
    drop it from the list. ``count(cards.id)`` skips the empty side of the join, while
    ``count(*)`` would count it and give one for a deck without cards. A card is due when its due
    date is not after ``now``, the rule of ``list_due_cards``. The decks are ordered as in
    ``list_decks``, the newest first.

    Parameters
    ----------
    session : AsyncSession
        The session in which the decks and the cards are read.
    owner_id : UUID
        The id of the user who owns the decks.
    params : PageParams
        The page that is asked for.
    due_only : bool, optional
        Keep only the decks that have a due card. The filter is applied before the page is cut,
        and the total counts the same decks.
    now : datetime, optional
        The moment that decides which cards are due, which must be timezone-aware. The default is
        the current time. A test passes a fixed moment, so it does not depend on the clock.

    Returns
    -------
    tuple[Sequence[DeckSummary], int]
        The decks of the page, from the newest to the oldest, and the number of all the decks of
        the user, which is the same number as in ``list_decks``, or with ``due_only`` the number
        of the decks that have a due card. The decks are empty after the
        last page, or if the user has no deck. The total counts the decks and not the rows of the
        join.
    """
    moment = now or datetime.now(UTC)
    due_cards = func.count(Card.id).filter(Card.due <= moment)
    query = (
        select(
            Deck.id,
            Deck.title,
            Deck.description,
            Deck.created_at,
            func.count(Card.id).label("card_count"),
            due_cards.label("due_count"),
        )
        .select_from(Deck)
        .outerjoin(Card, Card.deck_id == Deck.id)
        .where(Deck.owner_id == owner_id)
        .group_by(Deck.id)
        .order_by(Deck.created_at.desc(), Deck.id)
        .limit(params.limit)
        .offset(params.offset)
    )
    if due_only:
        # HAVING filters the groups, so it can ask about the count of a deck. WHERE filters rows
        # before they are grouped, and card_count would then count only the due cards.
        query = query.having(due_cards > 0)
    rows = await session.execute(query)
    summaries = [
        DeckSummary(
            id=row.id,
            title=row.title,
            description=row.description,
            created_at=row.created_at,
            card_count=row.card_count,
            due_count=row.due_count,
        )
        for row in rows
    ]
    if due_only:
        # The same moment, so the total and the page agree about which cards are due.
        totals = await count_due(session, owner_id, now=moment)
        return summaries, totals.deck_count
    return summaries, await count_decks(session, owner_id)
