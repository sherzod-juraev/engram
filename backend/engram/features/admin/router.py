"""Expose the administration as HTTP endpoints.

Every endpoint of this router needs the token of an admin. The check belongs to the router, so a
new endpoint cannot be added without it.
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.database import get_session
from engram.core.pagination import Page, PageParams, get_page_params
from engram.features.admin.dependencies import require_admin
from engram.features.admin.schemas import (
    AdminStats,
    AdminUserCreate,
    AdminUserRead,
    BlockRequest,
    UserSort,
)
from engram.features.admin.service import (
    AdminAccountError,
    UserNotFoundError,
    block_user,
    delete_user,
    list_users,
    unblock_user,
)
from engram.features.admin.stats import read_stats
from engram.features.users.models import User
from engram.features.users.service import EmailAlreadyRegisteredError, add_user

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])

_SessionDep = Annotated[AsyncSession, Depends(get_session)]
_PageDep = Annotated[PageParams, Depends(get_page_params)]


@router.get("/stats", response_model=AdminStats)
async def read_statistics(session: _SessionDep) -> AdminStats:
    """Give the totals of the server.

    Parameters
    ----------
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    AdminStats
        The numbers of accounts, decks, cards and reviews, without data about a single account.
    """
    return await read_stats(session)


@router.post("/users", status_code=status.HTTP_201_CREATED, response_model=AdminUserRead)
async def create_account(data: AdminUserCreate, session: _SessionDep) -> User:
    """Create an account, also while the registration is closed.

    Parameters
    ----------
    data : AdminUserCreate
        The email, the password and the names of the new account.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    User
        The new account, shown as ``AdminUserRead``, without the password hash.

    Raises
    ------
    HTTPException
        With status 409 if the email is already registered.
    """
    try:
        return await add_user(
            session,
            data.email,
            data.password,
            terms_version=None,
            first_name=data.first_name,
            last_name=data.last_name,
        )
    except EmailAlreadyRegisteredError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="The email is already registered"
        ) from error


@router.get("/users", response_model=Page[AdminUserRead])
async def read_users(
    session: _SessionDep,
    params: _PageDep,
    search: Annotated[str, Query(max_length=254)] = "",
    sort: UserSort = UserSort.NEWEST,
) -> Page[AdminUserRead]:
    """List one page of the accounts.

    Parameters
    ----------
    session : AsyncSession
        The database session of the request.
    params : PageParams
        The page and its size, from the query string.
    search : str
        A part of an email or of a name. An empty text lists every account.
    sort : UserSort
        The order of the list. The default is the newest account first.

    Returns
    -------
    Page[AdminUserRead]
        The accounts of the page, with the numbers of all the accounts that match.
    """
    users, total = await list_users(session, params, search, sort)
    items = [AdminUserRead.model_validate(user) for user in users]
    return Page[AdminUserRead].create(items, total, params)


@router.delete("/users/{user_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_account(user_id: UUID, session: _SessionDep) -> None:
    """Delete an account with its decks, cards, reviews and settings.

    Parameters
    ----------
    user_id : UUID
        The id of the account, from the path.
    session : AsyncSession
        The database session of the request.

    Raises
    ------
    HTTPException
        With status 404 if no account has the id, and with status 409 if the account is an admin.
    """
    try:
        await delete_user(session, user_id)
    except UserNotFoundError as error:
        raise _account_not_found() from error
    except AdminAccountError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="An admin account cannot be deleted"
        ) from error


def _account_not_found() -> HTTPException:
    """Build the answer for an id that no account has."""
    return HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="The account was not found")


@router.put("/users/{user_id}/block", response_model=AdminUserRead)
async def block_account(user_id: UUID, data: BlockRequest, session: _SessionDep) -> User:
    """Block an account and end its sessions.

    Parameters
    ----------
    user_id : UUID
        The id of the account, from the path.
    data : BlockRequest
        The reason of the block.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    User
        The blocked account, shown as ``AdminUserRead``.

    Raises
    ------
    HTTPException
        With status 404 if no account has the id, and with status 409 if the account is an admin.
    """
    try:
        return await block_user(session, user_id, data.reason)
    except UserNotFoundError as error:
        raise _account_not_found() from error
    except AdminAccountError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="An admin account cannot be blocked"
        ) from error


@router.delete("/users/{user_id}/block", response_model=AdminUserRead)
async def unblock_account(user_id: UUID, session: _SessionDep) -> User:
    """Remove the block of an account.

    Parameters
    ----------
    user_id : UUID
        The id of the account, from the path.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    User
        The account without a block, shown as ``AdminUserRead``.

    Raises
    ------
    HTTPException
        With status 404 if no account has the id.
    """
    try:
        return await unblock_user(session, user_id)
    except UserNotFoundError as error:
        raise _account_not_found() from error
