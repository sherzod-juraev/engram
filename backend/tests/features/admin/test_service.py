"""Test the change of the admin role against a real database."""

from __future__ import annotations

import pytest
from sqlalchemy import select, text

from engram.features.admin.service import set_admin
from engram.features.users.models import User
from tests.helpers import new_email

pytestmark = pytest.mark.anyio


async def add_user(session, email: str) -> None:
    """Add a user without the role."""
    session.add(User(email=email, password_hash="hash"))
    await session.commit()


async def is_admin(session, email: str) -> bool:
    """Read the role from the database."""
    return await session.scalar(select(User.is_admin).where(User.email == email)) is True


async def test_a_new_row_is_not_an_admin_by_the_default_of_the_database(session) -> None:
    """Plain SQL, so that the default of the model cannot hide a missing default."""
    email = new_email()

    await session.execute(
        text(
            "INSERT INTO users (id, email, password_hash) "
            "VALUES (gen_random_uuid(), :email, 'hash')"
        ),
        {"email": email},
    )

    assert await is_admin(session, email) is False


async def test_the_role_is_granted_and_revoked(session) -> None:
    email = new_email()
    await add_user(session, email)

    assert await set_admin(session, email, is_admin=True)
    assert await is_admin(session, email) is True
    assert await set_admin(session, email, is_admin=True)

    assert await set_admin(session, email, is_admin=False)
    assert await is_admin(session, email) is False


async def test_only_the_named_account_changes(session) -> None:
    named, other = new_email(), new_email()
    await add_user(session, named)
    await add_user(session, other)

    await set_admin(session, named, is_admin=True)

    assert await is_admin(session, other) is False


async def test_the_email_is_normalized(session) -> None:
    email = new_email()
    await add_user(session, email)

    assert await set_admin(session, f"  {email.upper()} ", is_admin=True)


async def test_an_unknown_email_is_reported(session) -> None:
    assert not await set_admin(session, new_email(), is_admin=True)
