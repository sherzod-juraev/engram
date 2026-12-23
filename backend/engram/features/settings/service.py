"""Read, change and reset the settings of a user.

The default values are written here and nowhere else. A user without a row in ``user_settings``
has them.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import delete, select
from sqlalchemy.dialects.postgresql import insert

from engram.features.settings.models import UserSettings
from engram.features.settings.schemas import SettingsRead

if TYPE_CHECKING:
    from uuid import UUID

    from sqlalchemy.ext.asyncio import AsyncSession

    from engram.features.settings.schemas import SettingsUpdate

DEFAULT_SETTINGS = SettingsRead(theme="system", accent="indigo", animations="system")


async def get_settings(session: AsyncSession, user_id: UUID) -> SettingsRead:
    """Give the settings of a user.

    Parameters
    ----------
    session : AsyncSession
        The session in which the settings are read.
    user_id : UUID
        The id of the user.

    Returns
    -------
    SettingsRead
        The stored settings, or ``DEFAULT_SETTINGS`` if the user has none.
    """
    # The columns are selected, not the object, so that the answer is never an object that the
    # session has kept from before a change.
    result = await session.execute(
        select(UserSettings.theme, UserSettings.accent, UserSettings.animations).where(
            UserSettings.user_id == user_id
        )
    )
    row = result.one_or_none()
    return DEFAULT_SETTINGS if row is None else SettingsRead.model_validate(row._asdict())


async def update_settings(
    session: AsyncSession, user_id: UUID, changes: SettingsUpdate
) -> SettingsRead:
    """Change some settings of a user and commit.

    One statement inserts the row or, if the user has one already, updates it. Two requests at
    the same moment therefore cannot both try to insert, and each changes only its own fields.

    Parameters
    ----------
    session : AsyncSession
        The session in which the settings are stored and committed.
    user_id : UUID
        The id of the user.
    changes : SettingsUpdate
        The fields to change. A field that is ``None`` stays as it is.

    Returns
    -------
    SettingsRead
        All the settings after the change.
    """
    values = changes.model_dump(exclude_none=True)
    if values:
        # A new row takes the defaults for the fields that the request does not name.
        statement = insert(UserSettings).values(
            user_id=user_id, **(DEFAULT_SETTINGS.model_dump() | values)
        )
        await session.execute(
            statement.on_conflict_do_update(index_elements=[UserSettings.user_id], set_=values)
        )
        await session.commit()
    return await get_settings(session, user_id)


async def reset_settings(session: AsyncSession, user_id: UUID) -> SettingsRead:
    """Delete the stored settings of a user and commit.

    Parameters
    ----------
    session : AsyncSession
        The session in which the row is deleted and committed.
    user_id : UUID
        The id of the user.

    Returns
    -------
    SettingsRead
        ``DEFAULT_SETTINGS``, which the user has from now on.
    """
    await session.execute(delete(UserSettings).where(UserSettings.user_id == user_id))
    await session.commit()
    return DEFAULT_SETTINGS
