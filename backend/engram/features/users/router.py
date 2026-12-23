"""Expose registration, login and the current user as HTTP endpoints.

The router validates the input, calls the service and turns its results and errors into
responses. The rules about users are in ``service.py``.
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.exceptions import RequestValidationError
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.config import get_auth_settings
from engram.core.database import get_session
from engram.core.dependencies import get_current_user_id
from engram.core.security import create_access_token
from engram.features.users.models import User
from engram.features.users.schemas import TokenRead, UserCreate, UserRead, UserUpdate
from engram.features.users.service import (
    EmailAlreadyRegisteredError,
    OutdatedTermsError,
    authenticate,
    create_user,
    get_user,
    update_names,
)

router = APIRouter(tags=["users"])

_SessionDep = Annotated[AsyncSession, Depends(get_session)]


def _user_is_gone() -> HTTPException:
    """Build the answer for a valid token whose user was deleted."""
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="The user no longer exists",
        headers={"WWW-Authenticate": "Bearer"},
    )


@router.post("/auth/register", status_code=status.HTTP_201_CREATED, response_model=UserRead)
async def register(data: UserCreate, session: _SessionDep) -> User:
    """Register a new user.

    Parameters
    ----------
    data : UserCreate
        The email, the password and the accepted version of the legal documents.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    User
        The new user, shown as ``UserRead``, without the password hash.

    Raises
    ------
    HTTPException
        With status 409 if the email is already registered.
    RequestValidationError
        Answered with status 422 if ``terms_version`` is not the current version. The body has
        the shape of every validation error, so the client finds the field in ``loc``.
    """
    try:
        return await create_user(session, data.email, data.password, data.terms_version)
    except OutdatedTermsError as error:
        raise RequestValidationError(
            [
                {
                    "type": "outdated_terms",
                    "loc": ("body", "terms_version"),
                    "msg": "The terms have changed. Read them and accept them again.",
                }
            ]
        ) from error
    except EmailAlreadyRegisteredError as error:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT, detail="The email is already registered"
        ) from error


@router.post("/auth/login", response_model=TokenRead)
async def login(
    form: Annotated[OAuth2PasswordRequestForm, Depends()], session: _SessionDep
) -> TokenRead:
    """Log in with an email and a password and receive an access token.

    The request is an OAuth2 form, so that the Authorize button of the interactive documentation
    works. The form field ``username`` holds the email, as the OAuth2 standard names it.

    Parameters
    ----------
    form : OAuth2PasswordRequestForm
        The form with the fields ``username`` and ``password``.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    TokenRead
        The access token and its type.

    Raises
    ------
    HTTPException
        With status 401 if the email is unknown or the password is wrong. The answer is the same
        in both cases.
    """
    user = await authenticate(session, form.username, form.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="The email or the password is wrong",
            headers={"WWW-Authenticate": "Bearer"},
        )
    return TokenRead(access_token=create_access_token(user.id, get_auth_settings()))


@router.get("/users/me", response_model=UserRead)
async def read_me(
    user_id: Annotated[UUID, Depends(get_current_user_id)], session: _SessionDep
) -> User:
    """Return the user who owns the access token of the request.

    Parameters
    ----------
    user_id : UUID
        The id from the token, supplied by ``get_current_user_id``.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    User
        The current user, shown as ``UserRead``.

    Raises
    ------
    HTTPException
        With status 401 if the token is valid but its user was deleted after the token was
        issued.
    """
    user = await get_user(session, user_id)
    if user is None:
        raise _user_is_gone()
    return user


@router.patch("/users/me", response_model=UserRead)
async def change_me(
    data: UserUpdate,
    user_id: Annotated[UUID, Depends(get_current_user_id)],
    session: _SessionDep,
) -> User:
    """Change the names of the current user.

    Parameters
    ----------
    data : UserUpdate
        The names to change. A field that the client did not send stays as it is.
    user_id : UUID
        The id from the token, supplied by ``get_current_user_id``.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    User
        The changed user, shown as ``UserRead``.

    Raises
    ------
    HTTPException
        With status 401 if the token is valid but its user was deleted after the token was
        issued.
    """
    user = await update_names(session, user_id, data.model_dump(exclude_unset=True))
    if user is None:
        raise _user_is_gone()
    return user
