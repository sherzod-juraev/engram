"""Define the database model of the decks feature."""

from __future__ import annotations

import uuid

from sqlalchemy import CheckConstraint, ForeignKey, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from engram.core.database import Base, CreatedAtMixin, UUIDPrimaryKeyMixin


class Deck(UUIDPrimaryKeyMixin, CreatedAtMixin, Base):
    """A named group of cards that belongs to one user.

    A user cannot have two decks with the same title, but two users can. The database enforces
    both rules, and it deletes the decks of a user together with the user.

    Attributes
    ----------
    owner_id : uuid.UUID
        The id of the user who owns the deck. A foreign key to ``users.id`` with
        ``ON DELETE CASCADE``.
    title : str
        The name of the deck, from 1 to 100 characters, unique for one owner.
    description : str
        The text about the deck, at most 1000 characters. An empty text means no description, so
        the value is never null.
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

    # The decks of a user are deleted with the user. The cards of a deck will be deleted in the
    # same way, so a deck is never left without its owner.
    owner_id: Mapped[uuid.UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    title: Mapped[str] = mapped_column(String(100))
    # An empty text means no description, so the column is never null.
    description: Mapped[str] = mapped_column(String(1000), server_default="")
