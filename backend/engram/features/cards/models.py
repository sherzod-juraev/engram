"""Define the database model of the cards feature."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, Float, ForeignKey, Index, String, func
from sqlalchemy.orm import Mapped, mapped_column

from engram.core.database import Base
from engram.scheduler.sm2 import MIN_EASE_FACTOR


class Card(Base):
    """A card of a deck: the text to learn and the state that tells when to review it.

    A card belongs to one deck, and the deck belongs to a user, so the owner of a card is found
    through its deck. The database deletes the cards of a deck together with the deck.

    The four columns ``ease_factor``, ``interval_days``, ``repetitions`` and ``due`` are the
    fields of ``engram.scheduler.CardState``. They have no default in the database, because the
    scheduler decides the state of a new card (``new_card``), and a second copy of its numbers
    here could disagree with it.

    Attributes
    ----------
    id : uuid.UUID
        The primary key. Python generates it.
    deck_id : uuid.UUID
        The id of the deck. A foreign key to ``decks.id`` with ``ON DELETE CASCADE``.
    front : str
        The question side of the card, from 1 to 2000 characters.
    back : str
        The answer side of the card, from 1 to 2000 characters.
    ease_factor : float
        How easy the card is. It is never below the minimum of the scheduler.
    interval_days : int
        The number of whole days between the last review and the due date. It is never negative.
    repetitions : int
        The number of successful reviews in a row. It is never negative.
    due : datetime
        The moment when the card must be reviewed, with time zone.
    created_at : datetime
        The moment of the creation, with time zone. The database sets it.
    """

    __tablename__ = "cards"
    __table_args__ = (
        # The schema strips the whitespace and refuses an empty text. These constraints are the
        # second line of defence, in the database itself.
        CheckConstraint("front <> ''", name="front_not_empty"),
        CheckConstraint("back <> ''", name="back_not_empty"),
        # The scheduler never produces these values, so a violation shows a bug in the code that
        # writes the state. The minimum comes from the scheduler, so it has one source.
        CheckConstraint(f"ease_factor >= {MIN_EASE_FACTOR}", name="ease_factor_minimum"),
        CheckConstraint("interval_days >= 0", name="interval_days_not_negative"),
        CheckConstraint("repetitions >= 0", name="repetitions_not_negative"),
        # The query for the due cards of a deck filters by `deck_id` and `due` and sorts by `due`,
        # so one index over both columns serves it. The convention names it after both columns,
        # `ix_cards_deck_id_due`. It also serves the list of the cards of a deck and the delete
        # of a deck, which look for the cards by `deck_id` alone, because `deck_id` is its first
        # column. That is why `deck_id` needs no index of its own.
        Index(None, "deck_id", "due"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # The cards of a deck are deleted with the deck.
    deck_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("decks.id", ondelete="CASCADE"))
    front: Mapped[str] = mapped_column(String(2000))
    back: Mapped[str] = mapped_column(String(2000))
    ease_factor: Mapped[float] = mapped_column(Float)
    interval_days: Mapped[int]
    repetitions: Mapped[int]
    due: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
