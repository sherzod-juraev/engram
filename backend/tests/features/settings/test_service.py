"""Test reading, changing and resetting the settings, with a real database."""

from __future__ import annotations

from typing import TYPE_CHECKING

import pytest

from engram.features.settings.schemas import SettingsRead, SettingsUpdate
from engram.features.settings.service import (
    DEFAULT_SETTINGS,
    get_settings,
    reset_settings,
    update_settings,
)
from engram.features.users.models import User
from tests.helpers import new_email

if TYPE_CHECKING:
    from uuid import UUID

pytestmark = pytest.mark.anyio


async def _user_id(session) -> UUID:
    user = User(email=new_email(), password_hash="hash")
    session.add(user)
    await session.commit()
    return user.id


async def test_a_new_user_has_the_defaults(session) -> None:
    """No row is needed for the defaults."""
    assert await get_settings(session, await _user_id(session)) == DEFAULT_SETTINGS


async def test_a_change_keeps_the_other_fields(session) -> None:
    """The first change creates the row, and a later one changes only what it names."""
    user_id = await _user_id(session)

    first = await update_settings(session, user_id, SettingsUpdate(theme="dark"))
    second = await update_settings(session, user_id, SettingsUpdate(accent="rose"))

    assert first == SettingsRead(theme="dark", accent="indigo", animations="system")
    assert second == SettingsRead(theme="dark", accent="rose", animations="system")
    assert await get_settings(session, user_id) == second


async def test_an_empty_change_changes_nothing(session) -> None:
    """A body without fields gives the current settings."""
    user_id = await _user_id(session)

    assert await update_settings(session, user_id, SettingsUpdate()) == DEFAULT_SETTINGS


async def test_reset_gives_the_defaults_and_keeps_other_users(session) -> None:
    """Only the row of the named user is deleted."""
    first, second = await _user_id(session), await _user_id(session)
    await update_settings(session, first, SettingsUpdate(animations="off"))
    await update_settings(session, second, SettingsUpdate(animations="off"))

    assert await reset_settings(session, first) == DEFAULT_SETTINGS
    assert await get_settings(session, first) == DEFAULT_SETTINGS
    assert (await get_settings(session, second)).animations == "off"
