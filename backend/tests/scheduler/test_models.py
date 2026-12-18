from dataclasses import FrozenInstanceError
from datetime import UTC, datetime, timedelta, timezone

import pytest

from engram.scheduler.models import (
    INITIAL_EASE_FACTOR,
    INITIAL_INTERVAL_DAYS,
    INITIAL_REPETITIONS,
    CardState,
    Grade,
    new_card,
)

NOW = datetime(2026, 12, 18, 12, 0, tzinfo=UTC)


@pytest.mark.parametrize(
    ("grade", "quality"),
    [(Grade.AGAIN, 1), (Grade.HARD, 3), (Grade.GOOD, 4), (Grade.EASY, 5)],
)
def test_grade_value_is_the_sm2_quality(grade, quality):
    assert grade == quality


def test_new_card_has_the_initial_values():
    card = new_card(NOW)

    assert card.ease_factor == INITIAL_EASE_FACTOR == 2.5
    assert card.interval_days == INITIAL_INTERVAL_DAYS == 0
    assert card.repetitions == INITIAL_REPETITIONS == 0


def test_new_card_is_due_immediately():
    assert new_card(NOW).due == NOW


def test_new_card_rejects_a_naive_datetime():
    with pytest.raises(ValueError, match="timezone-aware"):
        new_card(datetime(2026, 12, 18, 12, 0))


def test_card_state_rejects_a_naive_due():
    with pytest.raises(ValueError, match="timezone-aware"):
        CardState(ease_factor=2.5, interval_days=0, repetitions=0, due=datetime(2026, 12, 18))


def test_card_state_accepts_an_aware_due_in_any_timezone():
    tashkent = timezone(timedelta(hours=5))

    card = CardState(
        ease_factor=2.5,
        interval_days=0,
        repetitions=0,
        due=datetime(2026, 12, 18, 17, 0, tzinfo=tashkent),
    )

    # 17:00 in Tashkent (UTC+5) is the same moment as 12:00 UTC.
    assert card.due == NOW


def test_card_state_is_immutable():
    card = new_card(NOW)

    with pytest.raises(FrozenInstanceError):
        card.ease_factor = 3.0  # type: ignore[misc]
