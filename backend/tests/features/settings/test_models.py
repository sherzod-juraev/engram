"""Test the rules that the database enforces for the table ``user_settings``."""

from __future__ import annotations

import pytest
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError

from engram.features.settings.models import UserSettings
from engram.features.users.models import User
from tests.helpers import new_email

pytestmark = pytest.mark.anyio


async def _user(session) -> User:
    user = User(email=new_email(), password_hash="hash")
    session.add(user)
    await session.flush()
    return user


@pytest.mark.parametrize("field", ["theme", "accent", "animations"])
async def test_an_unknown_value_is_refused(session, field: str) -> None:
    """The check constraints refuse a value that the schema would refuse."""
    values = {"theme": "dark", "accent": "green", "animations": "off", field: "other"}
    session.add(UserSettings(user_id=(await _user(session)).id, **values))

    with pytest.raises(IntegrityError, match=f"ck_user_settings_{field}_known"):
        await session.flush()


async def test_the_settings_are_deleted_with_the_user(session) -> None:
    """No row is left without its user."""
    user = await _user(session)
    session.add(UserSettings(user_id=user.id, theme="dark", accent="rose", animations="off"))
    await session.flush()

    await session.execute(delete(User).where(User.id == user.id))

    count = await session.scalar(
        select(func.count()).select_from(UserSettings).where(UserSettings.user_id == user.id)
    )
    assert count == 0
