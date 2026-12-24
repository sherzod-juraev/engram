"""Define the database model of the users feature."""

from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, String, false, func
from sqlalchemy.orm import Mapped, mapped_column

from engram.core.database import Base


class User(Base):
    """A person who has registered in engram.

    The email is unique and always in lowercase. The database enforces both rules, so they hold
    even if a code path forgets to normalize the value.

    Attributes
    ----------
    id : uuid.UUID
        The primary key. Python generates it, so the migration does not depend on a function of
        PostgreSQL.
    email : str
        The address used to log in. At most 254 characters, which is the longest valid address.
    password_hash : str
        The encoded Argon2id hash of the password. The password itself is never stored.
    created_at : datetime
        The moment of registration, with time zone. The database sets it.
    terms_version : str | None
        The version of the legal documents that the user accepted, written as ``YYYY-MM-DD``.
        ``None`` for an account that is older than the acceptance.
    first_name : str | None
        The first name, at most 100 characters. ``None`` if the user gave none.
    last_name : str | None
        The last name, at most 100 characters. ``None`` if the user gave none.
    token_version : int
        The version that an access token must carry. A change of the password raises it, which
        ends every token that was issued before.
    is_admin : bool
        Whether the account has the admin role. Only the command of the feature ``admin`` changes
        it.
    blocked_at : datetime | None
        The moment at which an admin blocked the account, with time zone. ``None`` for an account
        that is not blocked.
    block_reason : str | None
        Why the account is blocked, at most 500 characters. The owner of the account is shown it
        at login. ``None`` exactly when ``blocked_at`` is.
    terms_accepted_at : datetime | None
        The moment of the acceptance, with time zone. ``None`` exactly when ``terms_version`` is.
    """

    __tablename__ = "users"
    # The service converts an email to lowercase. This constraint makes the database refuse any
    # other value, so `A@x.com` and `a@x.com` can never be two accounts.
    # A version without a time, or a time without a version, would not prove an acceptance.
    __table_args__ = (
        CheckConstraint("email = lower(email)", name="email_lowercase"),
        CheckConstraint(
            "(terms_version IS NULL) = (terms_accepted_at IS NULL)", name="terms_both_or_neither"
        ),
        CheckConstraint(
            "(blocked_at IS NULL) = (block_reason IS NULL)", name="block_both_or_neither"
        ),
    )

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    email: Mapped[str] = mapped_column(String(254), unique=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
    terms_version: Mapped[str | None] = mapped_column(String(10))
    terms_accepted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    first_name: Mapped[str | None] = mapped_column(String(100))
    last_name: Mapped[str | None] = mapped_column(String(100))
    # The server default gives the existing rows their value when the column is added.
    token_version: Mapped[int] = mapped_column(default=0, server_default="0")
    is_admin: Mapped[bool] = mapped_column(default=False, server_default=false())
    blocked_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    block_reason: Mapped[str | None] = mapped_column(String(500))
