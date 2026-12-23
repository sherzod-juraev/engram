"""Define the database model of the settings feature."""

from __future__ import annotations

import uuid

from sqlalchemy import CheckConstraint, ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column

from engram.core.database import Base


class UserSettings(Base):
    """The appearance settings that a user has chosen.

    A user has at most one row. A user without a row has the default settings, so no row is made
    at registration, and an old account needs none. The database deletes the row together with
    the user.

    Attributes
    ----------
    user_id : uuid.UUID
        The primary key and a foreign key to ``users.id`` with ``ON DELETE CASCADE``.
    theme : str
        ``system``, ``light`` or ``dark``.
    accent : str
        ``indigo``, ``green``, ``rose`` or ``amber``.
    animations : str
        ``system`` or ``off``.
    """

    __tablename__ = "user_settings"
    # The schema refuses any other value first. These constraints are the second line of defence.
    __table_args__ = (
        CheckConstraint("theme IN ('system', 'light', 'dark')", name="theme_known"),
        CheckConstraint("accent IN ('indigo', 'green', 'rose', 'amber')", name="accent_known"),
        CheckConstraint("animations IN ('system', 'off')", name="animations_known"),
    )

    user_id: Mapped[uuid.UUID] = mapped_column(
        ForeignKey("users.id", ondelete="CASCADE"), primary_key=True
    )
    theme: Mapped[str] = mapped_column(String(10))
    accent: Mapped[str] = mapped_column(String(10))
    animations: Mapped[str] = mapped_column(String(10))
