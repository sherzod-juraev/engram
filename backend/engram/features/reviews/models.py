"""Define the database model of the reviews feature."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, Float, ForeignKey, Index, String
from sqlalchemy.orm import Mapped, mapped_column

from engram.core.database import Base
from engram.scheduler import Grade
from engram.scheduler.sm2 import MIN_EASE_FACTOR

# The grades as the database stores them: the names of the members of `Grade` in lowercase. The
# schema of the request lists the same four names, and a test checks that the two lists agree, so
# a new grade of the scheduler cannot be added in one place only.
_GRADE_VALUES = ", ".join(f"'{grade.name.lower()}'" for grade in Grade)


class Review(Base):
    """One review of a card: the grade that the user gave and the state of the card around it.

    A review is a row of history. It is written when the user grades a card, and it is never
    changed. The state of the card before and after the review is stored with it, so the history
    stays true if the scheduler changes later, and the reason for a due date needs no new
    calculation. The owner of a review is the owner of its card, which is found through the deck.

    The eight columns of the state have no default in the database. The application takes them
    from the card and from the scheduler, and a default would be a second copy of that decision.

    Attributes
    ----------
    id : uuid.UUID
        The primary key. Python generates it.
    card_id : uuid.UUID
        The id of the reviewed card. A foreign key to ``cards.id`` with ``ON DELETE CASCADE``.
    grade : str
        The answer of the user: ``again``, ``hard``, ``good`` or ``easy``.
    reviewed_at : datetime
        The moment of the review, with time zone. It is the moment that the scheduler received.
    ease_factor_before : float
        The ease factor of the card before the review.
    ease_factor_after : float
        The ease factor of the card after the review.
    interval_days_before : int
        The interval of the card before the review, in days.
    interval_days_after : int
        The interval of the card after the review, in days.
    repetitions_before : int
        The number of successful reviews in a row before this review.
    repetitions_after : int
        The number of successful reviews in a row after this review.
    due_before : datetime
        The due date of the card before the review, with time zone.
    due_after : datetime
        The due date of the card after the review, with time zone.
    """

    __tablename__ = "reviews"
    __table_args__ = (
        CheckConstraint(f"grade IN ({_GRADE_VALUES})", name="grade_valid"),
        # The scheduler never produces these values, so a violation shows a bug in the code that
        # writes the review. The minimum comes from the scheduler, so it has one source.
        CheckConstraint(
            f"ease_factor_before >= {MIN_EASE_FACTOR}", name="ease_factor_before_minimum"
        ),
        CheckConstraint(
            f"ease_factor_after >= {MIN_EASE_FACTOR}", name="ease_factor_after_minimum"
        ),
        CheckConstraint("interval_days_before >= 0", name="interval_days_before_not_negative"),
        CheckConstraint("interval_days_after >= 0", name="interval_days_after_not_negative"),
        CheckConstraint("repetitions_before >= 0", name="repetitions_before_not_negative"),
        CheckConstraint("repetitions_after >= 0", name="repetitions_after_not_negative"),
        # The history of one card in the order of time is the query of the later steps. The index
        # starts with `card_id`, so it also finds the reviews of a card for the delete of the card.
        Index(None, "card_id", "reviewed_at"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # The reviews of a card are deleted with the card, and so with its deck and its user.
    card_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("cards.id", ondelete="CASCADE"))
    grade: Mapped[str] = mapped_column(String(5))
    reviewed_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    ease_factor_before: Mapped[float] = mapped_column(Float)
    ease_factor_after: Mapped[float] = mapped_column(Float)
    interval_days_before: Mapped[int]
    interval_days_after: Mapped[int]
    repetitions_before: Mapped[int]
    repetitions_after: Mapped[int]
    due_before: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    due_after: Mapped[datetime] = mapped_column(DateTime(timezone=True))
