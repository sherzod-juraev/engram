"""Define the data types of the scheduler: the grade, the card state and the new card.

This module is pure: it imports nothing from the rest of engram, so the scheduler can be used
and tested without the API and without the database.
"""

from __future__ import annotations

from dataclasses import dataclass
from enum import IntEnum, StrEnum
from typing import TYPE_CHECKING

if TYPE_CHECKING:
    from datetime import datetime

# The state of a card that has never been reviewed.
INITIAL_EASE_FACTOR = 2.5
INITIAL_INTERVAL_DAYS = 0
INITIAL_REPETITIONS = 0


class Grade(IntEnum):
    """The answer of the user to a review, from the worst to the best.

    The value of each member is the SM-2 quality ``q`` of that answer, so the algorithm can use
    a grade directly in its formulas.

    Attributes
    ----------
    AGAIN
        The user did not remember the card (``q = 1``).
    HARD
        The user remembered the card with serious difficulty (``q = 3``).
    GOOD
        The user remembered the card after a short hesitation (``q = 4``).
    EASY
        The user remembered the card without any effort (``q = 5``).
    """

    AGAIN = 1
    HARD = 3
    GOOD = 4
    EASY = 5


class IntervalRule(StrEnum):
    """The rule that gave a card its current due date.

    Attributes
    ----------
    NEW
        The card was never reviewed, so it is due from the moment of its creation.
    FIRST_PASS
        The first passed review in a row, which gives a fixed first interval.
    SECOND_PASS
        The second passed review in a row, which gives a fixed second interval.
    MULTIPLIED
        A later passed review: the previous interval times the ease factor.
    LAPSE
        The answer was AGAIN, so the card starts again.
    """

    NEW = "new"
    FIRST_PASS = "first_pass"
    SECOND_PASS = "second_pass"
    MULTIPLIED = "multiplied"
    LAPSE = "lapse"


@dataclass(frozen=True)
class CardState:
    """The scheduling state of one card.

    The state is immutable: a frozen dataclass cannot be changed after it is created, so the
    scheduler returns a new state instead of changing the old one.

    Attributes
    ----------
    ease_factor : float
        How easy the card is. A larger value makes the intervals grow faster.
    interval_days : int
        The number of whole days between the last review and the due date.
    repetitions : int
        The number of successful reviews in a row.
    due : datetime
        The moment when the card must be reviewed. It must be timezone-aware.

    Raises
    ------
    ValueError
        If ``due`` is a naive datetime, that is, it has no timezone.
    """

    ease_factor: float
    interval_days: int
    repetitions: int
    due: datetime

    def __post_init__(self) -> None:
        """Check the state after the dataclass has set the fields.

        Raises
        ------
        ValueError
            If ``due`` is a naive datetime. A naive datetime cannot be compared with an aware
            one, so it is rejected when the state is created and not later, at the comparison.
        """
        if self.due.utcoffset() is None:
            raise ValueError("due must be timezone-aware")


def new_card(now: datetime) -> CardState:
    """Create the state of a card that has never been reviewed.

    Parameters
    ----------
    now : datetime
        The current moment. It must be timezone-aware. The new card is due at this moment.

    Returns
    -------
    CardState
        The initial state: the ease factor 2.5, no repetitions, an interval of zero days and
        the due date equal to ``now``.

    Raises
    ------
    ValueError
        If ``now`` is a naive datetime.
    """
    return CardState(
        ease_factor=INITIAL_EASE_FACTOR,
        interval_days=INITIAL_INTERVAL_DAYS,
        repetitions=INITIAL_REPETITIONS,
        due=now,
    )
