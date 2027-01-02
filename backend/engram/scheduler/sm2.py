"""Schedule the next review of a card with the SM-2 algorithm."""

from __future__ import annotations

import math
from datetime import timedelta
from typing import TYPE_CHECKING

from engram.scheduler.models import CardState, Grade, IntervalRule

if TYPE_CHECKING:
    from datetime import datetime

# The ease factor never falls below this value, so the intervals keep growing.
MIN_EASE_FACTOR = 1.3
# The first two intervals are fixed numbers of the original SM-2.
FIRST_INTERVAL_DAYS = 1
SECOND_INTERVAL_DAYS = 6
# After AGAIN the card is shown again after this many days.
LAPSE_INTERVAL_DAYS = 1


def _round_half_up(value: float) -> int:
    """Round a number to the nearest integer, sending a half upward.

    Python ``round`` sends a half to the even number, so ``round(2.5)`` is 2. This function
    gives 3. The value is first rounded to 9 decimals, so that floating point noise, such as
    12.499999999999998 instead of 12.5, cannot move a value across a half.

    Parameters
    ----------
    value : float
        The number to round.

    Returns
    -------
    int
        The nearest integer, with a half rounded up.
    """
    return math.floor(round(value, 9) + 0.5)


def _updated_ease_factor(ease_factor: float, grade: Grade) -> float:
    """Compute the ease factor after a passed review.

    The formula is the one of SM-2: ``EF' = EF + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))``,
    where ``q`` is the grade. The change is +0.10 for EASY, 0 for GOOD and -0.14 for HARD. The
    result is rounded to 2 decimals, because every change is a multiple of 0.01, and it is never
    below ``MIN_EASE_FACTOR``.

    Parameters
    ----------
    ease_factor : float
        The ease factor before the review.
    grade : Grade
        The grade of the review. It must not be ``Grade.AGAIN``, which leaves the ease factor
        unchanged and does not use this function.

    Returns
    -------
    float
        The ease factor after the review.
    """
    # The distance of the answer from a perfect one: 0 for EASY, 1 for GOOD, 2 for HARD.
    gap = 5 - grade
    change = 0.1 - gap * (0.08 + gap * 0.02)
    return max(MIN_EASE_FACTOR, round(ease_factor + change, 2))


def _next_interval(previous_interval: int, repetitions: int, ease_factor: float) -> int:
    """Compute the interval after a passed review.

    The first passed review in a row gives ``FIRST_INTERVAL_DAYS``, the second gives
    ``SECOND_INTERVAL_DAYS``, and each later one multiplies the previous interval by the ease
    factor.

    Parameters
    ----------
    previous_interval : int
        The interval before the review, in days.
    repetitions : int
        The number of passed reviews in a row, counting the current one, so it is 1 for the
        first.
    ease_factor : float
        The ease factor after the update.

    Returns
    -------
    int
        The new interval, in whole days.
    """
    if repetitions == 1:
        return FIRST_INTERVAL_DAYS
    if repetitions == 2:
        return SECOND_INTERVAL_DAYS
    return _round_half_up(previous_interval * ease_factor)


def interval_rule(repetitions: int) -> IntervalRule:
    """Name the rule that a review used, from the repetitions that it left.

    It follows the branches of ``schedule`` and ``_next_interval``, so it must change together
    with them. A card without a review has no such rule: the caller uses ``IntervalRule.NEW``.

    Parameters
    ----------
    repetitions : int
        The number of passed reviews in a row after the review. It is 0 after AGAIN.

    Returns
    -------
    IntervalRule
        The rule of the review.
    """
    if repetitions == 0:
        return IntervalRule.LAPSE
    if repetitions == 1:
        return IntervalRule.FIRST_PASS
    if repetitions == 2:
        return IntervalRule.SECOND_PASS
    return IntervalRule.MULTIPLIED


def schedule(state: CardState, grade: Grade, now: datetime) -> CardState:
    """Compute the state of a card after a review.

    The function is pure: it does not read the clock and it does not change ``state``. The caller
    passes the current moment as ``now``, so the result depends only on the arguments.

    A passed review (HARD, GOOD or EASY) updates the ease factor, increases the repetitions and
    computes the new interval with the updated ease factor. AGAIN is a lapse: the repetitions
    start again from 0, the interval is ``LAPSE_INTERVAL_DAYS`` and the ease factor does not
    change. In both cases the card is due ``interval_days`` days after ``now``.

    Parameters
    ----------
    state : CardState
        The state of the card before the review.
    grade : Grade
        The answer of the user to the review.
    now : datetime
        The moment of the review. It must be timezone-aware.

    Returns
    -------
    CardState
        The new state of the card.

    Raises
    ------
    ValueError
        If ``now`` is a naive datetime.
    """
    if grade == Grade.AGAIN:
        return CardState(
            ease_factor=state.ease_factor,
            interval_days=LAPSE_INTERVAL_DAYS,
            repetitions=0,
            due=now + timedelta(days=LAPSE_INTERVAL_DAYS),
        )

    # The interval uses the ease factor after the update, so the grade acts at once.
    ease_factor = _updated_ease_factor(state.ease_factor, grade)
    repetitions = state.repetitions + 1
    interval_days = _next_interval(state.interval_days, repetitions, ease_factor)
    return CardState(
        ease_factor=ease_factor,
        interval_days=interval_days,
        repetitions=repetitions,
        due=now + timedelta(days=interval_days),
    )
