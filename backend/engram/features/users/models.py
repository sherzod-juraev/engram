from __future__ import annotations

import uuid
from datetime import datetime

from sqlalchemy import CheckConstraint, DateTime, String, func
from sqlalchemy.orm import Mapped, mapped_column

from engram.core.database import Base


class User(Base):
    __tablename__ = "users"
    # The service converts an email to lowercase. This constraint makes the database refuse any
    # other value, so `A@x.com` and `a@x.com` can never be two accounts.
    __table_args__ = (CheckConstraint("email = lower(email)", name="email_lowercase"),)

    # Python generates the id, so the migration does not depend on a function of PostgreSQL.
    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)
    # 254 characters is the longest email address that is valid.
    email: Mapped[str] = mapped_column(String(254), unique=True)
    # The encoded Argon2id hash, never the password.
    password_hash: Mapped[str] = mapped_column(String(255))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())
