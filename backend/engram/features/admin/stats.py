"""Count how much the whole server is used, for the administration.

Every number is a total over all accounts. No id, email or text of a deck or a card is read.
"""

from __future__ import annotations

from datetime import UTC, datetime, time, timedelta
from typing import TYPE_CHECKING

from sqlalchemy import Date, cast, func, select

from engram.features.admin.schemas import AccountStats, AdminStats, DayCount, ReviewStats
from engram.features.cards.models import Card
from engram.features.decks.models import Deck
from engram.features.reviews.models import Review
from engram.features.users.models import User

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession

# The number of days in the list of the reviews for each day, today included.
CHART_DAYS = 30


async def read_stats(session: AsyncSession, *, now: datetime | None = None) -> AdminStats:
    """Count the accounts, decks, cards and reviews.

    "The last 7 days" means the 7 times 24 hours before ``now``. The list for each day counts
    calendar days in UTC instead, because a bar of the chart stands for one date.

    Parameters
    ----------
    session : AsyncSession
        The session in which the rows are counted.
    now : datetime | None
        The moment at which the periods end, with time zone. ``None`` takes the clock of the
        server. A test passes its own moment.

    Returns
    -------
    AdminStats
        The totals of the server.
    """
    now = now or datetime.now(UTC)
    week_ago = now - timedelta(days=7)
    month_ago = now - timedelta(days=30)

    # One query for each table. A FILTER clause counts a part of the rows in the same pass.
    accounts = (
        await session.execute(
            select(
                func.count().label("total"),
                func.count(User.blocked_at).label("blocked"),
                func.count().filter(User.created_at.between(week_ago, now)).label("new_7_days"),
                func.count().filter(User.created_at.between(month_ago, now)).label("new_30_days"),
            ).select_from(User)
        )
    ).one()
    decks = await session.scalar(select(func.count()).select_from(Deck))
    cards = await session.scalar(select(func.count()).select_from(Card))
    reviews = (
        await session.execute(
            select(
                func.count().label("total"),
                func.count().filter(Review.reviewed_at.between(week_ago, now)).label("last_7_days"),
            ).select_from(Review)
        )
    ).one()
    # The owner of a review is the owner of the deck of its card.
    active = await session.scalar(
        select(func.count(Deck.owner_id.distinct()))
        .select_from(Review)
        .join(Card, Card.id == Review.card_id)
        .join(Deck, Deck.id == Card.deck_id)
        .where(Review.reviewed_at.between(week_ago, now))
    )

    return AdminStats(
        accounts=AccountStats.model_validate(accounts),
        decks=decks or 0,
        cards=cards or 0,
        reviews=ReviewStats.model_validate(reviews),
        active_accounts_7_days=active or 0,
        reviews_per_day=await _reviews_per_day(session, now),
    )


async def _reviews_per_day(session: AsyncSession, now: datetime) -> list[DayCount]:
    """Count the reviews of each of the last days, the oldest day first."""
    today = now.astimezone(UTC).date()
    first = today - timedelta(days=CHART_DAYS - 1)
    # The date of the moment in UTC, whatever time zone the database server uses.
    day = cast(func.timezone("UTC", Review.reviewed_at), Date).label("day")
    rows = await session.execute(
        select(day, func.count())
        .where(Review.reviewed_at >= datetime.combine(first, time.min, UTC))
        .where(Review.reviewed_at <= now)
        .group_by(day)
    )
    counts = {row[0]: row[1] for row in rows}
    # The database gives no row for a day without reviews, so the days are listed here.
    days = (first + timedelta(days=offset) for offset in range(CHART_DAYS))
    return [DayCount(date=each, count=counts.get(each, 0)) for each in days]
