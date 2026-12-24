"""Expose the administration as HTTP endpoints.

Every endpoint of this router needs the token of an admin. The check belongs to the router, so a
new endpoint cannot be added without it.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.database import get_session
from engram.core.pagination import Page, PageParams, get_page_params
from engram.features.admin.dependencies import require_admin
from engram.features.admin.schemas import AdminUserRead, UserSort
from engram.features.admin.service import list_users

router = APIRouter(prefix="/admin", tags=["admin"], dependencies=[Depends(require_admin)])

_SessionDep = Annotated[AsyncSession, Depends(get_session)]
_PageDep = Annotated[PageParams, Depends(get_page_params)]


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
