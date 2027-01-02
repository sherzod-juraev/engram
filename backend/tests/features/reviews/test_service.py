"""Test the service function of the reviews feature against a real database.

The expected values are calculated by hand from the rules of SM-2 and written as numbers, so a
test does not repeat the formula of the scheduler. The tests run in one transaction. The test that
forces a failure commits its setup first, so that the rollback has a state to return to.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from engram.core.pagination import PageParams
from engram.features.cards.models import Card
from engram.features.decks.service import create_deck
from engram.features.reviews import service
from engram.features.reviews.models import Review
from engram.features.reviews.service import explain_card, list_reviews, review_card
from engram.features.users.models import User
from engram.scheduler import Grade, IntervalRule
from tests.helpers import new_email

pytestmark = pytest.mark.anyio

NOW = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)
DAY = timedelta(days=1)


async def make_user(session) -> uuid.UUID:
    """Insert a user and return its id."""
    user = User(email=new_email(), password_hash="hash")
    session.add(user)
    await session.flush()
    return user.id


async def make_card(
    session,
    owner_id: uuid.UUID,
    *,
    ease_factor: float = 2.5,
    interval_days: int = 0,
    repetitions: int = 0,
    due: datetime = NOW - timedelta(hours=1),
) -> Card:
    """Create a deck of the user and a card in the given state, which is overdue by default."""
    deck = await create_deck(session, owner_id, "English", "")
    card = Card(
        deck_id=deck.id,
        front="cat",
        back="mushuk",
        ease_factor=ease_factor,
        interval_days=interval_days,
        repetitions=repetitions,
        due=due,
    )
    session.add(card)
    await session.flush()
    return card


async def reviews_of(session, card_id: uuid.UUID) -> list[Review]:
    """Read the reviews of a card, the oldest first."""
    result = await session.scalars(
        select(Review).where(Review.card_id == card_id).order_by(Review.reviewed_at)
    )
    return list(result.all())


# (the state before) -> (the grade) -> (the state after). Hand calculation with SM-2:
#   the first review in a row gives 1 day and the second gives 6 days;
#   EASY adds 0.10 to the ease factor, GOOD adds 0 and HARD takes 0.14;
#   a later interval is the old interval times the new ease factor, rounded half up;
#   AGAIN gives 1 day, sets the repetitions to 0 and leaves the ease factor.
FROM_NEW = (2.5, 0, 0)
FROM_THIRD = (2.5, 6, 2)


@pytest.mark.parametrize(
    ("before", "grade", "after"),
    [
        (FROM_NEW, Grade.GOOD, (2.5, 1, 1)),
        (FROM_NEW, Grade.EASY, (2.6, 1, 1)),
        (FROM_NEW, Grade.HARD, (2.36, 1, 1)),
        (FROM_NEW, Grade.AGAIN, (2.5, 1, 0)),
        (FROM_THIRD, Grade.GOOD, (2.5, 15, 3)),
        (FROM_THIRD, Grade.EASY, (2.6, 16, 3)),
        (FROM_THIRD, Grade.HARD, (2.36, 14, 3)),
        (FROM_THIRD, Grade.AGAIN, (2.5, 1, 0)),
    ],
)
async def test_review_card_changes_the_card_and_writes_the_review(
    session, before: tuple[float, int, int], grade: Grade, after: tuple[float, int, int]
) -> None:
    """The card gets the new state, and the review stores both states and the moment."""
    owner_id = await make_user(session)
    old_due = NOW - timedelta(hours=1)
    card = await make_card(
        session,
        owner_id,
        ease_factor=before[0],
        interval_days=before[1],
        repetitions=before[2],
        due=old_due,
    )

    result = await review_card(session, owner_id, card.id, grade, now=NOW)

    assert result is card
    assert (card.ease_factor, card.interval_days, card.repetitions) == after
    assert card.due == NOW + after[1] * DAY
    [review] = await reviews_of(session, card.id)
    assert review.grade == grade.name.lower()
    assert review.reviewed_at == NOW
    assert (review.ease_factor_before, review.interval_days_before) == before[:2]
    assert review.repetitions_before == before[2]
    assert review.due_before == old_due
    assert (review.ease_factor_after, review.interval_days_after) == after[:2]
    assert review.repetitions_after == after[2]
    assert review.due_after == NOW + after[1] * DAY


async def test_the_reviews_of_a_card_form_one_chain(session) -> None:
    """Each review starts where the one before it ended, and the intervals grow 1, 6, 15."""
    owner_id = await make_user(session)
    card = await make_card(session, owner_id)

    for step in range(3):
        await review_card(session, owner_id, card.id, Grade.GOOD, now=NOW + step * 10 * DAY)

    first, second, third = await reviews_of(session, card.id)
    assert [r.interval_days_after for r in (first, second, third)] == [1, 6, 15]
    assert [r.repetitions_after for r in (first, second, third)] == [1, 2, 3]
    for earlier, later in [(first, second), (second, third)]:
        assert later.ease_factor_before == earlier.ease_factor_after
        assert later.interval_days_before == earlier.interval_days_after
        assert later.repetitions_before == earlier.repetitions_after
        assert later.due_before == earlier.due_after
    assert (card.interval_days, card.repetitions, card.due) == (15, 3, third.due_after)


async def test_a_lapse_starts_the_repetitions_again(session) -> None:
    """After AGAIN the next GOOD is the first review in a row, so the interval is 1 day again."""
    owner_id = await make_user(session)
    card = await make_card(session, owner_id, interval_days=15, repetitions=3)

    await review_card(session, owner_id, card.id, Grade.AGAIN, now=NOW)
    await review_card(session, owner_id, card.id, Grade.GOOD, now=NOW + DAY)

    lapse, recovery = await reviews_of(session, card.id)
    assert (lapse.interval_days_before, lapse.interval_days_after) == (15, 1)
    assert (lapse.repetitions_before, lapse.repetitions_after) == (3, 0)
    assert (recovery.interval_days_before, recovery.interval_days_after) == (1, 1)
    assert (recovery.repetitions_before, recovery.repetitions_after) == (0, 1)


async def test_a_card_that_is_not_due_is_refused_and_nothing_changes(session) -> None:
    """A review one second before the due date raises, and no review is written."""
    owner_id = await make_user(session)
    due = NOW + timedelta(seconds=1)
    card = await make_card(session, owner_id, due=due)

    with pytest.raises(service.CardNotDueError):
        await review_card(session, owner_id, card.id, Grade.GOOD, now=NOW)

    assert (card.ease_factor, card.interval_days, card.repetitions, card.due) == (2.5, 0, 0, due)
    assert await reviews_of(session, card.id) == []


async def test_a_card_can_be_reviewed_at_the_moment_it_is_due(session) -> None:
    """The due date itself belongs to the time in which a review is accepted."""
    owner_id = await make_user(session)
    card = await make_card(session, owner_id, due=NOW)

    assert await review_card(session, owner_id, card.id, Grade.GOOD, now=NOW) is card


async def test_review_card_uses_one_moment_for_the_scheduler_and_the_review(session) -> None:
    """Without ``now`` the clock decides once: due is the moment of the review plus the interval."""
    owner_id = await make_user(session)
    card = await make_card(session, owner_id)
    started = datetime.now(UTC)

    await review_card(session, owner_id, card.id, Grade.GOOD)

    finished = datetime.now(UTC)
    [review] = await reviews_of(session, card.id)
    assert started <= review.reviewed_at <= finished
    assert card.due == review.reviewed_at + DAY


async def test_review_card_is_none_for_a_foreign_or_unknown_card_and_writes_nothing(
    session,
) -> None:
    """The answer is the same for both, and the card and the history stay as they were."""
    owner_id = await make_user(session)
    other_id = await make_user(session)
    card = await make_card(session, owner_id)
    state = (card.ease_factor, card.interval_days, card.repetitions, card.due)

    assert await review_card(session, other_id, card.id, Grade.GOOD, now=NOW) is None
    assert await review_card(session, owner_id, uuid.uuid4(), Grade.GOOD, now=NOW) is None

    assert (card.ease_factor, card.interval_days, card.repetitions, card.due) == state
    # Only the reviews of this card are counted: the database may hold other rows, for example the
    # ones that were written by hand during development.
    written = select(func.count()).select_from(Review).where(Review.card_id == card.id)
    assert await session.scalar(written) == 0


async def test_a_failed_review_changes_neither_the_card_nor_the_history(
    session, monkeypatch: pytest.MonkeyPatch
) -> None:
    """The change of the card and the new review are one transaction: both or neither.

    The review is built with a grade that the check constraint refuses, so the insert fails when
    the function commits. After the rollback, the card must have its old state in the database,
    and the table must have no review. The card is read by columns, not as an object, because the
    object in memory has the new values until the session expires it.
    """
    owner_id = await make_user(session)
    card = await make_card(session, owner_id, interval_days=6, repetitions=2)
    card_id, old_due = card.id, card.due
    await session.commit()

    def broken_review(**fields: object) -> Review:
        return Review(**{**fields, "grade": "bad"})

    monkeypatch.setattr(service, "Review", broken_review)
    with pytest.raises(IntegrityError, match="ck_reviews_grade_valid"):
        await review_card(session, owner_id, card_id, Grade.GOOD, now=NOW)
    await session.rollback()

    row = (
        await session.execute(
            select(Card.ease_factor, Card.interval_days, Card.repetitions, Card.due).where(
                Card.id == card_id
            )
        )
    ).one()
    assert tuple(row) == (2.5, 6, 2, old_due)
    assert await reviews_of(session, card_id) == []


async def test_list_reviews_gives_pages_with_the_newest_review_first(session) -> None:
    """Three reviews on pages of two: the two newest, then the oldest, and then nothing."""
    owner_id = await make_user(session)
    card = await make_card(session, owner_id)
    moments = [NOW, NOW + 10 * DAY, NOW + 20 * DAY]
    for moment in moments:
        await review_card(session, owner_id, card.id, Grade.GOOD, now=moment)

    pages = []
    for page in (1, 2, 3):
        found = await list_reviews(session, owner_id, card.id, PageParams(page=page, page_size=2))
        # None means a card that the user does not have, which would be a failure here.
        assert found is not None
        reviews, total = found
        pages.append(([review.reviewed_at for review in reviews], total))

    assert pages == [
        ([moments[2], moments[1]], 3),
        ([moments[0]], 3),
        ([], 3),
    ]


async def test_list_reviews_is_empty_for_a_new_card_and_none_for_a_foreign_one(session) -> None:
    """A card without reviews is not the same answer as a card that the user does not have."""
    owner_id = await make_user(session)
    other_id = await make_user(session)
    card = await make_card(session, owner_id)
    params = PageParams(page=1, page_size=20)

    assert await list_reviews(session, owner_id, card.id, params) == ([], 0)
    assert await list_reviews(session, other_id, card.id, params) is None
    assert await list_reviews(session, owner_id, uuid.uuid4(), params) is None


async def test_explain_card_names_the_rule_of_the_newest_review(session) -> None:
    """A new card, three passes in a row and then a lapse give the five rules."""
    owner_id = await make_user(session)
    card = await make_card(session, owner_id)
    new = await explain_card(session, owner_id, card.id)
    assert new is not None
    assert (new.rule, new.last_review, new.due) == (IntervalRule.NEW, None, card.due)

    steps = [
        (Grade.GOOD, NOW, IntervalRule.FIRST_PASS),
        (Grade.GOOD, NOW + 10 * DAY, IntervalRule.SECOND_PASS),
        (Grade.GOOD, NOW + 20 * DAY, IntervalRule.MULTIPLIED),
        (Grade.AGAIN, NOW + 100 * DAY, IntervalRule.LAPSE),
    ]
    for grade, moment, rule in steps:
        await review_card(session, owner_id, card.id, grade, now=moment)
        explanation = await explain_card(session, owner_id, card.id)

        assert explanation is not None
        assert explanation.rule is rule
        assert explanation.last_review is not None
        assert explanation.last_review.reviewed_at == moment
        assert explanation.due == card.due


async def test_explain_card_is_none_for_a_foreign_or_unknown_card(session) -> None:
    """Only the owner gets an explanation."""
    owner_id = await make_user(session)
    other_id = await make_user(session)
    card = await make_card(session, owner_id)

    assert await explain_card(session, other_id, card.id) is None
    assert await explain_card(session, owner_id, uuid.uuid4()) is None
