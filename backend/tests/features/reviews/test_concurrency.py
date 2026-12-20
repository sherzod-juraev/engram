"""Test with two real connections that a review waits for the lock of the card.

The other tests run in one transaction that is rolled back, so two requests cannot wait for each
other there. This test opens two sessions that commit, as two requests of the application do. It
writes real rows, so it removes them at the end by deleting the user, and the database cascades
the delete through the decks, the cards and the reviews.
"""

from __future__ import annotations

import asyncio
import contextlib
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import delete, select
from sqlalchemy.ext.asyncio import async_sessionmaker

from engram.core.config import get_database_settings
from engram.core.database import create_engine
from engram.features.cards.service import create_card, get_card_for_update
from engram.features.decks.service import create_deck
from engram.features.reviews.models import Review
from engram.features.reviews.service import review_card
from engram.features.users.models import User
from engram.scheduler import Grade
from tests.helpers import new_email

pytestmark = pytest.mark.anyio

FIRST = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)
SECOND = FIRST + timedelta(minutes=1)
# How long the test waits to see that the second review does not finish. A review takes a few
# milliseconds, so half a second is long enough to show that it is blocked and not just slow.
WAIT = 0.5
TIMEOUT = 20


async def test_a_second_review_waits_and_starts_from_the_state_of_the_first() -> None:
    """While the first request holds the lock, the second one waits and then builds on its result.

    Without the lock, both requests would read the new card and the second one would start from
    the interval 0, so its review would show ``before = 0``. With the lock, it reads the interval
    1 that the first review wrote. The test is the proof that the history is one chain.

    A failing test must not hang the suite, so the body has a time limit, the waiting request is
    cancelled when the test ends, and the rows are removed in every case.
    """
    engine = create_engine(get_database_settings())
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    owner_id = None
    try:
        async with asyncio.timeout(TIMEOUT):
            async with sessions() as setup:
                user = User(email=new_email(), password_hash="hash")
                setup.add(user)
                await setup.flush()
                owner_id = user.id
                deck = await create_deck(setup, owner_id, "English", "")
                card = await create_card(setup, owner_id, deck.id, "cat", "mushuk")
                assert card is not None
                card_id = card.id

            await _review_while_the_card_is_locked(sessions, owner_id, card_id)

            async with sessions() as check:
                rows = (
                    await check.scalars(
                        select(Review).where(Review.card_id == card_id).order_by(Review.reviewed_at)
                    )
                ).all()
            assert [(r.interval_days_before, r.interval_days_after) for r in rows] == [
                (0, 1),
                (1, 6),
            ]
            assert [(r.repetitions_before, r.repetitions_after) for r in rows] == [(0, 1), (1, 2)]
    finally:
        try:
            if owner_id is not None:
                async with sessions() as cleanup:
                    await cleanup.execute(delete(User).where(User.id == owner_id))
                    await cleanup.commit()
        finally:
            await engine.dispose()


async def _review_while_the_card_is_locked(sessions, owner_id, card_id) -> None:
    """Hold the lock in one session, start a review in another, and release the lock by a review.

    Parameters
    ----------
    sessions : async_sessionmaker[AsyncSession]
        The factory of the two sessions.
    owner_id : uuid.UUID
        The id of the owner of the card.
    card_id : uuid.UUID
        The id of the card.
    """
    async with sessions() as first, sessions() as second:
        assert await get_card_for_update(first, owner_id, card_id) is not None
        waiting = asyncio.create_task(
            review_card(second, owner_id, card_id, Grade.GOOD, now=SECOND)
        )
        try:
            await asyncio.sleep(WAIT)
            assert not waiting.done()

            await review_card(first, owner_id, card_id, Grade.GOOD, now=FIRST)
            await waiting
        finally:
            if not waiting.done():
                waiting.cancel()
                with contextlib.suppress(asyncio.CancelledError):
                    await waiting
