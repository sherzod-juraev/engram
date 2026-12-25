"""Test the totals of the server."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from engram.features.admin.service import set_admin
from engram.features.admin.stats import read_stats
from engram.features.cards.models import Card
from engram.features.decks.models import Deck
from engram.features.reviews.models import Review
from engram.features.users.models import User
from tests.helpers import new_email

pytestmark = pytest.mark.anyio

# A moment long before any real row, so the periods of a test hold only the rows of the test.
NOW = datetime(2001, 3, 31, 12, tzinfo=UTC)


@pytest.fixture
async def admin(client, session, alice):
    """Give the account of ``alice`` with the admin role."""
    me = await client.get("/users/me", headers=alice.headers)
    await set_admin(session, me.json()["email"], is_admin=True)
    return alice


async def add_user(session, *, age_days: float = 0, blocked: bool = False) -> User:
    """Add an account that was created some days before ``NOW``."""
    user = User(
        email=new_email(),
        password_hash="hash",
        created_at=NOW - timedelta(days=age_days),
        blocked_at=NOW if blocked else None,
        block_reason="Spam" if blocked else None,
    )
    session.add(user)
    await session.commit()
    return user


async def add_card(session, user: User) -> Card:
    """Add a deck with one card for the user."""
    deck = Deck(owner_id=user.id, title=new_email())
    session.add(deck)
    await session.flush()
    card = Card(
        deck_id=deck.id,
        front="front",
        back="back",
        ease_factor=2.5,
        interval_days=0,
        repetitions=0,
        due=NOW,
    )
    session.add(card)
    await session.commit()
    return card


async def add_review(session, card: Card, at: datetime) -> None:
    """Add a review of the card at a moment."""
    session.add(
        Review(
            card_id=card.id,
            grade="good",
            reviewed_at=at,
            ease_factor_before=2.5,
            ease_factor_after=2.5,
            interval_days_before=0,
            interval_days_after=1,
            repetitions_before=0,
            repetitions_after=1,
            due_before=at,
            due_after=at + timedelta(days=1),
        )
    )
    await session.commit()


async def test_the_accounts_are_counted_by_state_and_age(session) -> None:
    before = (await read_stats(session, now=NOW)).accounts

    await add_user(session, age_days=1)
    await add_user(session, age_days=10, blocked=True)
    await add_user(session, age_days=40)
    # Created after the moment of the statistics, so it is new in no period.
    await add_user(session, age_days=-1)

    after = (await read_stats(session, now=NOW)).accounts
    assert after.total - before.total == 4
    assert after.blocked - before.blocked == 1
    assert after.new_7_days == 1
    assert after.new_30_days == 2


async def test_decks_cards_and_reviews_are_counted(session) -> None:
    before = await read_stats(session, now=NOW)
    user = await add_user(session)
    card = await add_card(session, user)
    await add_card(session, user)

    await add_review(session, card, NOW - timedelta(days=6))
    await add_review(session, card, NOW - timedelta(days=8))

    after = await read_stats(session, now=NOW)
    assert after.decks - before.decks == 2
    assert after.cards - before.cards == 2
    assert after.reviews.total - before.reviews.total == 2
    assert after.reviews.last_7_days == 1


async def test_an_account_is_active_once_however_often_it_reviews(session) -> None:
    active = await add_card(session, await add_user(session))
    idle = await add_card(session, await add_user(session))

    await add_review(session, active, NOW - timedelta(days=1))
    await add_review(session, active, NOW - timedelta(days=2))
    await add_review(session, idle, NOW - timedelta(days=8))

    assert (await read_stats(session, now=NOW)).active_accounts_7_days == 1


async def test_each_of_the_last_30_days_has_its_count(session) -> None:
    card = await add_card(session, await add_user(session))
    # The first and the last second of one day in UTC.
    await add_review(session, card, datetime(2001, 3, 30, 0, 0, 0, tzinfo=UTC))
    await add_review(session, card, datetime(2001, 3, 30, 23, 59, 59, tzinfo=UTC))
    # The oldest day of the list, and the day before it.
    await add_review(session, card, datetime(2001, 3, 2, 0, 0, 0, tzinfo=UTC))
    await add_review(session, card, datetime(2001, 3, 1, 23, 59, 59, tzinfo=UTC))

    days = (await read_stats(session, now=NOW)).reviews_per_day

    assert len(days) == 30
    assert [days[0].date.isoformat(), days[-1].date.isoformat()] == ["2001-03-02", "2001-03-31"]
    assert {day.date.isoformat(): day.count for day in days if day.count} == {
        "2001-03-02": 1,
        "2001-03-30": 2,
    }


async def test_the_answer_holds_numbers_and_dates_only(client, session, admin) -> None:
    response = await client.get("/admin/stats", headers=admin.headers)

    assert response.status_code == 200, response.text
    body = response.json()
    assert set(body) == {
        "accounts",
        "decks",
        "cards",
        "reviews",
        "active_accounts_7_days",
        "reviews_per_day",
    }
    assert set(body["accounts"]) == {"total", "blocked", "new_7_days", "new_30_days"}
    assert set(body["reviews"]) == {"total", "last_7_days"}
    assert set(body["reviews_per_day"][0]) == {"date", "count"}
