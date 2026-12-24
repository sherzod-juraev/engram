"""Grant and revoke the admin role.

No endpoint calls these functions. The role changes only through the command in ``cli.py``, which
needs access to the server.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import select

from engram.features.users.models import User
from engram.features.users.service import normalize_email

if TYPE_CHECKING:
    from sqlalchemy.ext.asyncio import AsyncSession


async def set_admin(session: AsyncSession, email: str, *, is_admin: bool) -> bool:
    """Set the admin role of the account with this email and commit.

    Parameters
    ----------
    session : AsyncSession
        The session in which the user is changed and committed.
    email : str
        The email of the account. It is normalized before the search.
    is_admin : bool
        ``True`` grants the role, ``False`` revokes it. Setting the role that the account already
        has changes nothing and is not an error.

    Returns
    -------
    bool
        ``True`` if the account exists, ``False`` if no account has the email.
    """
    user = await session.scalar(select(User).where(User.email == normalize_email(email)))
    if user is None:
        return False
    user.is_admin = is_admin
    await session.commit()
    return True
