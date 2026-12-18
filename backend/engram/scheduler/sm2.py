"""Schedule the next review of a card with the SM-2 algorithm."""

from datetime import datetime

from engram.scheduler.models import CardState, Grade


def schedule(state: CardState, grade: Grade, now: datetime) -> CardState:
    """Compute the state of a card after a review.

    The function is pure: it does not read the clock and it does not change ``state``. The caller
    passes the current moment as ``now``, so the result depends only on the arguments.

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
    NotImplementedError
        Always, until the SM-2 formulas are written in the next issue.
    """
    raise NotImplementedError("The SM-2 algorithm is not implemented yet.")
