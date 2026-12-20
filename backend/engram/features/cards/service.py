"""Create, find, change and delete the cards of a user.

The functions work with an ``AsyncSession`` and know nothing about HTTP. A card has no owner of
its own: its owner is the owner of its deck. The rule for who owns a deck is in
``engram.features.decks.service.get_deck``, and every function here asks it, so the rule stays in
one place. A card of another user is therefore the same as a card that does not exist.
``get_session`` never commits, so a function that changes data calls ``session.commit()`` itself.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import func, select

from engram.features.cards.models import Card
from engram.features.decks.service import get_deck
from engram.scheduler import new_card

if TYPE_CHECKING:
    from collections.abc import Sequence
    from uuid import UUID

    from sqlalchemy.ext.asyncio import AsyncSession

    from engram.core.pagination import PageParams


async def create_card(
    session: AsyncSession,
    owner_id: UUID,
    deck_id: UUID,
    front: str,
    back: str,
    *,
    now: datetime | None = None,
) -> Card | None:
    """Create a card in a deck of a user and commit.

    The card starts in the state that the scheduler gives to a new card, so it is due at once.

    Parameters
    ----------
    session : AsyncSession
        The session in which the card is added and committed.
    owner_id : UUID
        The id of the user who must own the deck.
    deck_id : UUID
        The id of the deck that receives the card.
    front : str
        The question side of the card.
    back : str
        The answer side of the card.
    now : datetime, optional
        The moment of the creation, which must be timezone-aware. The default is the current
        time. A test passes a fixed moment to check the due date.

    Returns
    -------
    Card | None
        The stored card, or ``None`` if the user has no deck with this id.
    """
    deck = await get_deck(session, owner_id, deck_id)
    if deck is None:
        return None
    state = new_card(now or datetime.now(UTC))
    card = Card(
        deck_id=deck.id,
        front=front,
        back=back,
        ease_factor=state.ease_factor,
        interval_days=state.interval_days,
        repetitions=state.repetitions,
        due=state.due,
    )
    session.add(card)
    await session.commit()
    return card


async def list_cards(
    session: AsyncSession, owner_id: UUID, deck_id: UUID, params: PageParams
) -> tuple[Sequence[Card], int] | None:
    """List one page of the cards of a deck of a user, the newest first.

    The order is ``created_at`` from the newest, and then ``id``, so two cards with the same time
    cannot change places between two requests.

    Parameters
    ----------
    session : AsyncSession
        The session in which the cards are read.
    owner_id : UUID
        The id of the user who must own the deck.
    deck_id : UUID
        The id of the deck.
    params : PageParams
        The page that is asked for.

    Returns
    -------
    tuple[Sequence[Card], int] | None
        The cards of the page, from the newest to the oldest, and the number of all the cards of
        the deck. The cards are empty after the last page, or if the deck has no card. The result
        is ``None`` if the user has no deck with this id, which is not the same as an empty deck.
    """
    deck = await get_deck(session, owner_id, deck_id)
    if deck is None:
        return None
    result = await session.scalars(
        select(Card)
        .where(Card.deck_id == deck.id)
        .order_by(Card.created_at.desc(), Card.id)
        .limit(params.limit)
        .offset(params.offset)
    )
    total = await session.execute(
        select(func.count()).select_from(Card).where(Card.deck_id == deck.id)
    )
    return result.all(), total.scalar_one()


async def list_due_cards(
    session: AsyncSession,
    owner_id: UUID,
    deck_id: UUID,
    *,
    limit: int,
    now: datetime | None = None,
) -> Sequence[Card] | None:
    """List the cards of a deck of a user that are due for a review, the most overdue first.

    A card is due when its due date is not after ``now``. The cards are ordered by the due date,
    so a card that has waited the longest comes first, and by the id, so the order is the same
    when two cards have the same due date. The query uses the index on ``deck_id`` and ``due``.

    Parameters
    ----------
    session : AsyncSession
        The session in which the cards are read.
    owner_id : UUID
        The id of the user who must own the deck.
    deck_id : UUID
        The id of the deck.
    limit : int
        The largest number of cards to return. The caller checks the range.
    now : datetime, optional
        The moment that decides which cards are due, which must be timezone-aware. The default is
        the current time. A test passes a fixed moment, so it does not depend on the clock.

    Returns
    -------
    Sequence[Card] | None
        At most ``limit`` due cards of the deck. The list is empty if no card is due. The result
        is ``None`` if the user has no deck with this id, which is not the same as an empty list.
    """
    deck = await get_deck(session, owner_id, deck_id)
    if deck is None:
        return None
    result = await session.scalars(
        select(Card)
        .where(Card.deck_id == deck.id, Card.due <= (now or datetime.now(UTC)))
        .order_by(Card.due, Card.id)
        .limit(limit)
    )
    return result.all()


async def get_card(session: AsyncSession, owner_id: UUID, card_id: UUID) -> Card | None:
    """Find a card of a user by id.

    The function reads the card first and then asks whether the user owns its deck. That is two
    queries, but the rule for the owner of a deck stays in the decks feature.

    Parameters
    ----------
    session : AsyncSession
        The session in which the card is read.
    owner_id : UUID
        The id of the user who must own the deck of the card.
    card_id : UUID
        The id of the card.

    Returns
    -------
    Card | None
        The card, or ``None`` if no card has this id or if its deck belongs to another user.
    """
    card = await session.get(Card, card_id)
    if card is None or await get_deck(session, owner_id, card.deck_id) is None:
        return None
    return card


async def get_card_for_update(session: AsyncSession, owner_id: UUID, card_id: UUID) -> Card | None:
    """Find a card of a user by id and lock its row until the transaction ends.

    The function is for a change that depends on the state that it reads, such as a review: the
    new state is computed from the old one. The query ends with ``FOR UPDATE``, so a second
    request for the same card waits until the first one commits or rolls back, and then reads the
    state that the first one wrote. Without the lock, both requests would compute from the same
    old state, and one result would be lost.

    The lock is taken first, and the owner is checked after it. The answer for a card of another
    user is the same as for a card that does not exist. The lock is held until the session ends.

    Parameters
    ----------
    session : AsyncSession
        The session in which the card is read. Its transaction holds the lock.
    owner_id : UUID
        The id of the user who must own the deck of the card.
    card_id : UUID
        The id of the card.

    Returns
    -------
    Card | None
        The card with the state that is in the database now, or ``None`` if no card has this id or
        if its deck belongs to another user.
    """
    # populate_existing replaces the values of a card that this session has already loaded, so the
    # card has the state that the lock protects and not an older copy.
    card = await session.scalar(
        select(Card)
        .where(Card.id == card_id)
        .with_for_update()
        .execution_options(populate_existing=True)
    )
    if card is None or await get_deck(session, owner_id, card.deck_id) is None:
        return None
    return card


async def update_card(
    session: AsyncSession, card: Card, *, front: str | None = None, back: str | None = None
) -> Card:
    """Change the front or the back of a card and commit.

    The scheduling state does not change.

    Parameters
    ----------
    session : AsyncSession
        The session in which the card is changed and committed.
    card : Card
        The card to change. The caller has already checked that the user owns it.
    front : str | None
        The new question side. ``None`` leaves it as it is.
    back : str | None
        The new answer side. ``None`` leaves it as it is.

    Returns
    -------
    Card
        The changed card.
    """
    if front is not None:
        card.front = front
    if back is not None:
        card.back = back
    await session.commit()
    return card


async def delete_card(session: AsyncSession, card: Card) -> None:
    """Delete a card and commit. The deck of the card stays.

    Parameters
    ----------
    session : AsyncSession
        The session in which the card is deleted and committed.
    card : Card
        The card to delete. The caller has already checked that the user owns it.
    """
    await session.delete(card)
    await session.commit()
