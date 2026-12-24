"""Read, block and delete accounts for the administration and change the admin role.

No endpoint changes the role. It changes only through the command in ``cli.py``, which needs
access to the server.
"""

from __future__ import annotations

from datetime import UTC, datetime
from typing import TYPE_CHECKING

from sqlalchemy import func, or_, select

from engram.features.admin.schemas import UserSort
from engram.features.users.models import User
from engram.features.users.service import normalize_email

if TYPE_CHECKING:
    from collections.abc import Sequence
    from uuid import UUID

    from sqlalchemy.ext.asyncio import AsyncSession

    from engram.core.pagination import PageParams

# Names are compared in lowercase, and an account without a name comes last in both directions.
# Accounts with equal names, or without any, follow their email. The last key of each order is
# unique, so two accounts keep their places on every request.
_ORDERS = {
    UserSort.NEWEST: (User.created_at.desc(), User.id),
    UserSort.OLDEST: (User.created_at.asc(), User.id),
    UserSort.NAME_ASC: (
        func.lower(User.first_name).asc().nulls_last(),
        func.lower(User.last_name).asc().nulls_last(),
        User.email,
    ),
    UserSort.NAME_DESC: (
        func.lower(User.first_name).desc().nulls_last(),
        func.lower(User.last_name).desc().nulls_last(),
        User.email,
    ),
}


async def list_users(
    session: AsyncSession, params: PageParams, search: str, sort: UserSort
) -> tuple[Sequence[User], int]:
    """List one page of the accounts that match a search.

    Parameters
    ----------
    session : AsyncSession
        The session in which the accounts are read.
    params : PageParams
        The page that is asked for.
    search : str
        A part of an email or of a full name, written as first name, space, last name. Case is
        ignored, and ``%`` and ``_`` stand for themselves. Spaces around the text are removed, and
        an empty text matches every account.
    sort : UserSort
        The order of the list.

    Returns
    -------
    tuple[Sequence[User], int]
        The accounts of the page and the number of all the accounts that match.
    """
    conditions = []
    text = search.strip()
    if text:
        full_name = func.concat_ws(" ", User.first_name, User.last_name)
        conditions.append(
            or_(
                User.email.icontains(text, autoescape=True),
                full_name.icontains(text, autoescape=True),
            )
        )
    total = await session.scalar(select(func.count()).select_from(User).where(*conditions))
    result = await session.scalars(
        select(User)
        .where(*conditions)
        .order_by(*_ORDERS[sort])
        .limit(params.limit)
        .offset(params.offset)
    )
    return result.all(), total or 0


class UserNotFoundError(Exception):
    """No account has the id."""


class AdminAccountError(Exception):
    """The account is an admin, so it cannot be blocked or deleted."""


async def _find_user(session: AsyncSession, user_id: UUID) -> User:
    """Give the account with this id, or raise ``UserNotFoundError``."""
    user = await session.get(User, user_id)
    if user is None:
        raise UserNotFoundError
    return user


async def block_user(session: AsyncSession, user_id: UUID, reason: str) -> User:
    """Block an account, end its sessions and commit.

    Blocking a blocked account replaces the reason and the time.

    Parameters
    ----------
    session : AsyncSession
        The session in which the account is changed and committed.
    user_id : UUID
        The id of the account.
    reason : str
        Why the account is blocked. The owner of the account reads it at login.

    Returns
    -------
    User
        The blocked account.

    Raises
    ------
    UserNotFoundError
        If no account has the id.
    AdminAccountError
        If the account is an admin. The role must be revoked on the server first.
    """
    user = await _find_user(session, user_id)
    if user.is_admin:
        raise AdminAccountError
    user.blocked_at = datetime.now(UTC)
    user.block_reason = reason
    # Every token carries the version at which it was issued, so raising it ends them all.
    user.token_version += 1
    await session.commit()
    return user


async def unblock_user(session: AsyncSession, user_id: UUID) -> User:
    """Remove the block of an account and commit.

    The tokens that were issued before the block stay refused. Unblocking an account that is not
    blocked changes nothing.

    Parameters
    ----------
    session : AsyncSession
        The session in which the account is changed and committed.
    user_id : UUID
        The id of the account.

    Returns
    -------
    User
        The account without a block.

    Raises
    ------
    UserNotFoundError
        If no account has the id.
    """
    user = await _find_user(session, user_id)
    user.blocked_at = None
    user.block_reason = None
    await session.commit()
    return user


async def delete_user(session: AsyncSession, user_id: UUID) -> None:
    """Delete an account with all its data and commit.

    The database removes the decks, cards, reviews and settings of the account, because their
    foreign keys delete them with their owner.

    Parameters
    ----------
    session : AsyncSession
        The session in which the account is deleted and committed.
    user_id : UUID
        The id of the account.

    Raises
    ------
    UserNotFoundError
        If no account has the id.
    AdminAccountError
        If the account is an admin. The role must be revoked on the server first, so a stolen
        token cannot remove an admin.
    """
    user = await _find_user(session, user_id)
    if user.is_admin:
        raise AdminAccountError
    await session.delete(user)
    await session.commit()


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
