"""Let only an admin reach the endpoints of the administration."""

from __future__ import annotations

from typing import Annotated

from fastapi import Depends, HTTPException, status

from engram.features.users.dependencies import get_current_user
from engram.features.users.models import User


async def require_admin(user: Annotated[User, Depends(get_current_user)]) -> None:
    """Refuse a user who is not an admin.

    The role is read from the database in every request and is not written in the token, so a
    revoked role stops working at once.

    Parameters
    ----------
    user : User
        The user of the token, supplied by ``get_current_user``, which answers 401 without a
        valid token.

    Raises
    ------
    fastapi.HTTPException
        With status 403 if the user is not an admin.
    """
    if not user.is_admin:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Administrator rights are required"
        )
