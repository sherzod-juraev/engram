"""Define the request and response bodies of the reviews feature.

The schema is separate from the model ``Review``, as in the other features. It refuses a field
that it does not declare, so a client cannot send ``due``, ``ease_factor`` or ``card_id`` and have
it ignored in silence. The status is 422. The server computes the new state of the card, and the
client says only how well it remembered the card. The history of a card is shown with
``ReviewRead``.
"""

from __future__ import annotations

from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict

from engram.scheduler import Grade, IntervalRule

# The grades as the client writes them: the names of the members of `Grade` in lowercase. The
# model of the review stores the same four names, and a test checks that the lists agree.
GradeName = Literal["again", "hard", "good", "easy"]


class ReviewCreate(BaseModel):
    """The body of a request that reviews a card.

    The card comes from the path, and the time comes from the server clock, so the body has only
    the grade.

    Attributes
    ----------
    grade : GradeName
        How well the user remembered the card: ``again``, ``hard``, ``good`` or ``easy``. Any
        other text is refused.
    """

    model_config = ConfigDict(extra="forbid")

    grade: GradeName

    def to_grade(self) -> Grade:
        """Return the grade as the member of the scheduler enum.

        Returns
        -------
        Grade
            The member whose name is the text of the request, for example ``Grade.GOOD`` for
            ``good``.
        """
        return Grade[self.grade.upper()]


class ReviewRead(BaseModel):
    """One review of the history of a card, as the API shows it.

    The card is not repeated here, because the path of the request names it.

    Attributes
    ----------
    id : UUID
        The id of the review.
    grade : GradeName
        The answer of the user.
    reviewed_at : datetime
        The moment of the review, with time zone.
    ease_factor_before, ease_factor_after : float
        The ease factor of the card before and after the review.
    interval_days_before, interval_days_after : int
        The interval before and after, in days.
    repetitions_before, repetitions_after : int
        The number of successful reviews in a row before and after.
    due_before, due_after : datetime
        The due date of the card before and after, with time zone.
    """

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    grade: GradeName
    reviewed_at: datetime
    ease_factor_before: float
    ease_factor_after: float
    interval_days_before: int
    interval_days_after: int
    repetitions_before: int
    repetitions_after: int
    due_before: datetime
    due_after: datetime


class ExplanationRead(BaseModel):
    """Why a card is due at its due date, as the API shows it.

    Attributes
    ----------
    due : datetime
        The due date of the card, with time zone.
    rule : IntervalRule
        ``new``, ``first_pass``, ``second_pass``, ``multiplied`` or ``lapse``.
    last_review : ReviewRead | None
        The review that applied the rule, or ``None`` for the rule ``new``.
    """

    model_config = ConfigDict(from_attributes=True)

    due: datetime
    rule: IntervalRule
    last_review: ReviewRead | None
