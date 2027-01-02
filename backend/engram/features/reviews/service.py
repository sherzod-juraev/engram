"""Review the cards of a user and read the history of the reviews.

The functions work with an ``AsyncSession`` and know nothing about HTTP. A review asks the
scheduler for the new state of a card, changes the card and writes the review in one transaction.
The owner of a card is found by ``engram.features.cards.service``, so the rule for who owns a card
stays in the cards feature. ``get_session`` never commits, so the function calls
``session.commit()`` itself.
"""

from __future__ import annotations

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import func, select

from engram.features.cards.service import get_card, get_card_for_update
from engram.features.reviews.models import Review
from engram.scheduler import CardState, IntervalRule, interval_rule, schedule

if TYPE_CHECKING:
    from collections.abc import Sequence
    from uuid import UUID

    from sqlalchemy.ext.asyncio import AsyncSession

    from engram.core.pagination import PageParams
    from engram.features.cards.models import Card
    from engram.scheduler import Grade


class CardNotDueError(Exception):
    """A card was reviewed before its due date."""


@dataclass(frozen=True)
class Explanation:
    """Why a card is due at its due date.

    Attributes
    ----------
    due : datetime
        The due date of the card.
    rule : IntervalRule
        The rule that gave this date.
    last_review : Review | None
        The review that applied the rule, or ``None`` for a card that was never reviewed.
    """

    due: datetime
    rule: IntervalRule
    last_review: Review | None


async def review_card(
    session: AsyncSession,
    owner_id: UUID,
    card_id: UUID,
    grade: Grade,
    *,
    now: datetime | None = None,
) -> Card | None:
    """Grade a card of a user: change its state and write the review.

    The card is locked first, so two reviews of the same card run one after the other, and the
    second one starts from the state that the first one wrote. The history of a card is then one
    chain: the state after a review is the state before the next one. The scheduler computes the
    new state from the old one, the card gets the new state, and the review stores both states.
    The change of the card and the new review are committed together, so one cannot exist
    without the other. A review before the due date is refused, because the scheduler does not
    use the elapsed time and would treat it as if the whole interval had passed. The check runs
    after the lock, so of two parallel reviews of the same card only one succeeds.

    Parameters
    ----------
    session : AsyncSession
        The session in which the card is changed and the review is written.
    owner_id : UUID
        The id of the user who must own the deck of the card.
    card_id : UUID
        The id of the card.
    grade : Grade
        The answer of the user.
    now : datetime, optional
        The moment of the review, which must be timezone-aware. The scheduler and the review get
        the same moment. The default is the current time. A test passes a fixed moment, so it does
        not depend on the clock.

    Returns
    -------
    Card | None
        The card with its new state, or ``None`` if no card has this id or if its deck belongs to
        another user. In that case nothing is written.

    Raises
    ------
    CardNotDueError
        If the due date of the card is later than the moment of the review. Nothing is written.
    """
    card = await get_card_for_update(session, owner_id, card_id)
    if card is None:
        return None
    moment = now or datetime.now(UTC)
    if card.due > moment:
        raise CardNotDueError
    before = CardState(card.ease_factor, card.interval_days, card.repetitions, card.due)
    after = schedule(before, grade, moment)
    card.ease_factor = after.ease_factor
    card.interval_days = after.interval_days
    card.repetitions = after.repetitions
    card.due = after.due
    session.add(
        Review(
            card_id=card.id,
            grade=grade.name.lower(),
            reviewed_at=moment,
            ease_factor_before=before.ease_factor,
            ease_factor_after=after.ease_factor,
            interval_days_before=before.interval_days,
            interval_days_after=after.interval_days,
            repetitions_before=before.repetitions,
            repetitions_after=after.repetitions,
            due_before=before.due,
            due_after=after.due,
        )
    )
    await session.commit()
    return card


async def list_reviews(
    session: AsyncSession, owner_id: UUID, card_id: UUID, params: PageParams
) -> tuple[Sequence[Review], int] | None:
    """List one page of the reviews of a card of a user, the newest first.

    The order is ``reviewed_at`` from the newest, and then ``id``, so two reviews with the same
    time cannot change places between two requests. The card is only read, so it is not locked.

    Parameters
    ----------
    session : AsyncSession
        The session in which the reviews are read.
    owner_id : UUID
        The id of the user who must own the deck of the card.
    card_id : UUID
        The id of the card.
    params : PageParams
        The page that is asked for.

    Returns
    -------
    tuple[Sequence[Review], int] | None
        The reviews of the page and the number of all the reviews of the card. The reviews are
        empty after the last page, or if the card was never reviewed. The result is ``None`` if
        the user has no card with this id.
    """
    card = await get_card(session, owner_id, card_id)
    if card is None:
        return None
    result = await session.scalars(
        select(Review)
        .where(Review.card_id == card.id)
        .order_by(Review.reviewed_at.desc(), Review.id)
        .limit(params.limit)
        .offset(params.offset)
    )
    total = await session.execute(
        select(func.count()).select_from(Review).where(Review.card_id == card.id)
    )
    return result.all(), total.scalar_one()


async def explain_card(session: AsyncSession, owner_id: UUID, card_id: UUID) -> Explanation | None:
    """Explain the due date of a card of a user from its newest review.

    The newest review is the first one of the history, in the same order as ``list_reviews``.
    Nothing is changed, so the card is not locked.

    Parameters
    ----------
    session : AsyncSession
        The session in which the card and the review are read.
    owner_id : UUID
        The id of the user who must own the deck of the card.
    card_id : UUID
        The id of the card.

    Returns
    -------
    Explanation | None
        The explanation, or ``None`` if the user has no card with this id.
    """
    card = await get_card(session, owner_id, card_id)
    if card is None:
        return None
    last = await session.scalar(
        select(Review)
        .where(Review.card_id == card.id)
        .order_by(Review.reviewed_at.desc(), Review.id)
        .limit(1)
    )
    rule = IntervalRule.NEW if last is None else interval_rule(last.repetitions_after)
    return Explanation(due=card.due, rule=rule, last_review=last)
