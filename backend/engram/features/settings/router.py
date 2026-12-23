"""Expose the settings of the current user as HTTP endpoints.

Every endpoint needs a bearer token, and the settings are always those of the user of the token.
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.database import get_session
from engram.features.settings.schemas import SettingsRead, SettingsUpdate
from engram.features.settings.service import get_settings, reset_settings, update_settings
from engram.features.users.dependencies import get_current_user_id

router = APIRouter(prefix="/settings", tags=["settings"])

_SessionDep = Annotated[AsyncSession, Depends(get_session)]
_UserDep = Annotated[UUID, Depends(get_current_user_id)]


@router.get("", response_model=SettingsRead)
async def read(user_id: _UserDep, session: _SessionDep) -> SettingsRead:
    """Return the settings of the current user.

    Parameters
    ----------
    user_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    SettingsRead
        The stored settings or the defaults.
    """
    return await get_settings(session, user_id)


@router.patch("", response_model=SettingsRead)
async def update(data: SettingsUpdate, user_id: _UserDep, session: _SessionDep) -> SettingsRead:
    """Change some settings of the current user.

    Parameters
    ----------
    data : SettingsUpdate
        The fields to change.
    user_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    SettingsRead
        All the settings after the change.
    """
    return await update_settings(session, user_id, data)


@router.delete("", response_model=SettingsRead)
async def reset(user_id: _UserDep, session: _SessionDep) -> SettingsRead:
    """Set the settings of the current user back to the defaults.

    Parameters
    ----------
    user_id : UUID
        The id of the current user, from the token.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    SettingsRead
        The defaults.
    """
    return await reset_settings(session, user_id)
