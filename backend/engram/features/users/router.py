"""Expose registration, login and the current user as HTTP endpoints.

The router validates the input, calls the service and turns its results and errors into
responses. The rules about users are in ``service.py``.
"""

from __future__ import annotations

from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status
from fastapi.exceptions import RequestValidationError
from fastapi.security import OAuth2PasswordRequestForm
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.config import get_auth_settings
from engram.core.database import get_session
from engram.core.security import create_access_token
from engram.features.users.dependencies import get_current_user
from engram.features.users.models import User
from engram.features.users.schemas import (
    EmailChange,
    PasswordChange,
    RegistrationRead,
    TokenRead,
    UserCreate,
    UserRead,
    UserUpdate,
)
from engram.features.users.service import (
    EmailAlreadyRegisteredError,
    OutdatedTermsError,
    WrongPasswordError,
    authenticate,
    change_email,
    change_password,
    create_user,
    update_names,
)

router = APIRouter(tags=["users"])

_SessionDep = Annotated[AsyncSession, Depends(get_session)]


_CurrentUserDep = Annotated[User, Depends(get_current_user)]


def _wrong_password() -> RequestValidationError:
    """Build the answer for a wrong current password.

    It is a validation error of the field and not a 401, because a 401 tells the client that the
    token is not good any more.
    """
    return RequestValidationError(
        [
            {
                "type": "wrong_password",
                "loc": ("body", "current_password"),
                "msg": "The current password is wrong.",
            }
        ]
    )


def _token_for(user: User) -> TokenRead:
    """Build the answer with a new token of the user."""
    token = create_access_token(user.id, user.token_version, get_auth_settings())
    return TokenRead(access_token=token)


def _email_taken() -> HTTPException:
    """Build the answer for an email that another account has."""
    return HTTPException(
        status_code=status.HTTP_409_CONFLICT, detail="The email is already registered"
    )


@router.get("/auth/registration", response_model=RegistrationRead)
async def read_registration() -> RegistrationRead:
    """Tell whether a visitor may create an account.

    The endpoint needs no token, because the frontend asks before anyone is logged in.

    Returns
    -------
    RegistrationRead
        The setting ``registration_open`` of the configuration.
    """
    return RegistrationRead(open=get_auth_settings().registration_open)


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
        With status 403 if the registration is closed, and with status 409 if the email is
        already registered.
    RequestValidationError
        Answered with status 422 if ``terms_version`` is not the current version. The body has
        the shape of every validation error, so the client finds the field in ``loc``.
    """
    if not get_auth_settings().registration_open:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="The registration is closed"
        )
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
        raise _email_taken() from error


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
        in both cases. With status 403 and the reason if the password is right and the account is
        blocked.
    """
    user = await authenticate(session, form.username, form.password)
    if user is None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="The email or the password is wrong",
            headers={"WWW-Authenticate": "Bearer"},
        )
    # Only after the password: somebody who only knows an email does not learn of the block.
    if user.blocked_at is not None:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"The account is blocked. Reason: {user.block_reason}",
        )
    return _token_for(user)


@router.get("/users/me", response_model=UserRead)
async def read_me(user: _CurrentUserDep) -> User:
    """Return the user who owns the access token of the request.

    Parameters
    ----------
    user : User
        The user of the token, supplied by ``get_current_user``, which answers 401 otherwise.

    Returns
    -------
    User
        The current user, shown as ``UserRead``.
    """
    return user


@router.patch("/users/me", response_model=UserRead)
async def change_me(data: UserUpdate, user: _CurrentUserDep, session: _SessionDep) -> User:
    """Change the names of the current user.

    Parameters
    ----------
    data : UserUpdate
        The names to change. A field that the client did not send stays as it is.
    user : User
        The current user.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    User
        The changed user, shown as ``UserRead``.
    """
    return await update_names(session, user, data.model_dump(exclude_unset=True))


@router.put("/users/me/email", response_model=UserRead)
async def put_email(data: EmailChange, user: _CurrentUserDep, session: _SessionDep) -> User:
    """Change the email of the current user.

    Parameters
    ----------
    data : EmailChange
        The new email and the current password.
    user : User
        The current user.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    User
        The changed user, shown as ``UserRead``. The token of the request stays good.

    Raises
    ------
    HTTPException
        With status 409 if another account has the email.
    RequestValidationError
        Answered with status 422 if the current password is wrong.
    """
    try:
        return await change_email(session, user, data.new_email, data.current_password)
    except WrongPasswordError as error:
        raise _wrong_password() from error
    except EmailAlreadyRegisteredError as error:
        raise _email_taken() from error


@router.put("/users/me/password", response_model=TokenRead)
async def put_password(
    data: PasswordChange, user: _CurrentUserDep, session: _SessionDep
) -> TokenRead:
    """Change the password of the current user and end the other sessions.

    Every token that was issued before is refused from now on, the one of this request too. The
    answer holds a new token, so the user who changes the password stays logged in.

    Parameters
    ----------
    data : PasswordChange
        The current and the new password.
    user : User
        The current user.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    TokenRead
        A new access token.

    Raises
    ------
    RequestValidationError
        Answered with status 422 if the current password is wrong.
    """
    try:
        user = await change_password(session, user, data.current_password, data.new_password)
    except WrongPasswordError as error:
        raise _wrong_password() from error
    return _token_for(user)
