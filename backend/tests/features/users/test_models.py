"""Test the rules that the database enforces for the table ``users``."""

from __future__ import annotations

import uuid
from datetime import datetime

import pytest
from sqlalchemy.exc import IntegrityError

from engram.features.users.models import User
from tests.helpers import new_email

pytestmark = pytest.mark.anyio


async def test_id_and_created_at_are_set(session) -> None:
    """Python sets the id, and the database sets the time of creation, with a time zone."""
    user = User(email=new_email(), password_hash="hash")
    session.add(user)
    await session.flush()
    await session.refresh(user)

    assert isinstance(user.id, uuid.UUID)
    assert isinstance(user.created_at, datetime)
    assert user.created_at.tzinfo is not None


async def test_duplicate_email_is_refused(session) -> None:
    """The unique constraint refuses a second user with the same email."""
    email = new_email()
    session.add(User(email=email, password_hash="hash"))
    await session.flush()

    session.add(User(email=email, password_hash="hash"))
    with pytest.raises(IntegrityError, match="uq_users_email"):
        await session.flush()


async def test_uppercase_email_is_refused(session) -> None:
    """The check constraint refuses an email that is not in lowercase."""
    session.add(User(email=new_email().replace("test-", "Test-"), password_hash="hash"))

    with pytest.raises(IntegrityError, match="ck_users_email_lowercase"):
        await session.flush()
