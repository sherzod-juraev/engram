from __future__ import annotations

from datetime import UTC, datetime, timedelta

import pytest

from engram.scheduler import (
    CardState,
    Grade,
    IntervalRule,
    interval_rule,
    new_card,
    schedule,
)

NOW = datetime(2026, 12, 18, 12, 0, tzinfo=UTC)


def make_state(ease_factor: float, repetitions: int, interval_days: int) -> CardState:
    return CardState(
        ease_factor=ease_factor,
        interval_days=interval_days,
        repetitions=repetitions,
        due=NOW,
    )


# The expected results are derived by hand from the SM-2 formulas, see the table "Expected
# results for tests" of the scheduler specification. A state is (ease factor, repetitions,
# interval in days).
@pytest.mark.parametrize(
    ("before", "grade", "after"),
    [
        pytest.param((2.5, 0, 0), Grade.GOOD, (2.5, 1, 1), id="01-new-good"),
        pytest.param((2.5, 0, 0), Grade.EASY, (2.6, 1, 1), id="02-new-easy"),
        pytest.param((2.5, 0, 0), Grade.HARD, (2.36, 1, 1), id="03-new-hard"),
        pytest.param((2.5, 0, 0), Grade.AGAIN, (2.5, 0, 1), id="04-new-again"),
        pytest.param((2.5, 1, 1), Grade.GOOD, (2.5, 2, 6), id="05-second-repetition-is-6-days"),
        pytest.param((2.5, 2, 6), Grade.GOOD, (2.5, 3, 15), id="06-good-multiplies-by-ease"),
        pytest.param((2.5, 2, 6), Grade.EASY, (2.6, 3, 16), id="07-easy-uses-updated-ease"),
        pytest.param((2.5, 2, 6), Grade.HARD, (2.36, 3, 14), id="08-hard-uses-updated-ease"),
        pytest.param((2.5, 2, 6), Grade.AGAIN, (2.5, 0, 1), id="09-lapse-resets-repetitions"),
        pytest.param((2.5, 2, 5), Grade.GOOD, (2.5, 3, 13), id="10-half-rounds-up"),
        pytest.param((1.3, 3, 10), Grade.HARD, (1.3, 4, 13), id="11-ease-floor-from-1.3"),
        pytest.param((1.4, 3, 10), Grade.HARD, (1.3, 4, 13), id="12-ease-floor-from-1.4"),
        pytest.param((1.3, 3, 10), Grade.AGAIN, (1.3, 0, 1), id="13-lapse-keeps-low-ease"),
    ],
)
def test_schedule_follows_the_specification_table(
    before: tuple[float, int, int],
    grade: Grade,
    after: tuple[float, int, int],
) -> None:
    result = schedule(make_state(*before), grade, NOW)

    expected_ease_factor, expected_repetitions, expected_interval = after
    assert result.ease_factor == pytest.approx(expected_ease_factor)
    assert result.repetitions == expected_repetitions
    assert result.interval_days == expected_interval


def test_due_is_now_plus_the_interval() -> None:
    result = schedule(make_state(2.5, 2, 6), Grade.GOOD, NOW)

    assert result.interval_days == 15
    assert result.due == datetime(2027, 1, 2, 12, 0, tzinfo=UTC)
    assert result.due == NOW + timedelta(days=15)


def test_three_good_answers_on_a_new_card_give_1_6_and_15_days() -> None:
    state = new_card(NOW)
    results = []

    for _ in range(3):
        state = schedule(state, Grade.GOOD, NOW)
        results.append((state.repetitions, state.interval_days))

    assert results == [(1, 1), (2, 6), (3, 15)]
    assert state.ease_factor == pytest.approx(2.5)


def test_the_intervals_start_again_after_a_lapse() -> None:
    state = schedule(make_state(2.5, 2, 6), Grade.AGAIN, NOW)
    results = []

    for _ in range(3):
        state = schedule(state, Grade.GOOD, NOW)
        results.append((state.repetitions, state.interval_days))

    assert results == [(1, 1), (2, 6), (3, 15)]


def test_repeated_hard_answers_stop_at_the_ease_factor_floor() -> None:
    state = new_card(NOW)

    for _ in range(20):
        state = schedule(state, Grade.HARD, NOW)
        assert state.ease_factor >= 1.3

    assert state.ease_factor == pytest.approx(1.3)


def test_schedule_is_pure() -> None:
    before = make_state(2.5, 2, 6)

    first = schedule(before, Grade.GOOD, NOW)
    second = schedule(before, Grade.GOOD, NOW)

    assert first == second
    assert before == make_state(2.5, 2, 6)


def test_schedule_rejects_a_naive_now() -> None:
    with pytest.raises(ValueError, match="timezone-aware"):
        schedule(new_card(NOW), Grade.GOOD, datetime(2026, 12, 18, 12, 0))


@pytest.mark.parametrize(
    ("repetitions", "rule"),
    [
        (0, IntervalRule.LAPSE),
        (1, IntervalRule.FIRST_PASS),
        (2, IntervalRule.SECOND_PASS),
        (3, IntervalRule.MULTIPLIED),
        (10, IntervalRule.MULTIPLIED),
    ],
)
def test_interval_rule_follows_the_repetitions(repetitions: int, rule: IntervalRule) -> None:
    assert interval_rule(repetitions) is rule
