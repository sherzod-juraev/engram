"""Define the database model of the decks feature."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, String, UniqueConstraint, func
from sqlalchemy.orm import Mapped, mapped_column

from engram.core.database import Base


class Deck(Base):
    """A named group of cards that belongs to one user.

    A user cannot have two decks with the same title, but two users can. The database enforces
    both rules, and it deletes the decks of a user together with the user.

    Attributes
    ----------
    id : uuid.UUID
        The primary key. Python generates it.
    owner_id : uuid.UUID
        The id of the user who owns the deck. A foreign key to ``users.id`` with
        ``ON DELETE CASCADE``.
    title : str
        The name of the deck, from 1 to 100 characters, unique for one owner.
    description : str
        The text about the deck, at most 1000 characters. An empty text means no description, so
        the value is never null.
    created_at : datetime
        The moment of the creation, with time zone. The database sets it.
    """

    __tablename__ = "decks"
    __table_args__ = (
        # The schema strips the whitespace and refuses an empty title. This constraint is the
        # second line of defence, in the database itself.
        CheckConstraint("title <> ''", name="title_not_empty"),
        # A user cannot have two decks with the same title, but two users can. The index of this
        # constraint also serves the list of the decks of one user, because `owner_id` is its
        # first column, so no separate index on `owner_id` is needed.
        UniqueConstraint("owner_id", "title"),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # The decks of a user are deleted with the user. The cards of a deck will be deleted in the
    # same way, so a deck is never left without its owner.
    owner_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(100))
    # An empty text means no description, so the column is never null.
    description: Mapped[str] = mapped_column(String(1000), server_default="")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
