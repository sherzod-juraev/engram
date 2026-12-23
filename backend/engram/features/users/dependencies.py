"""FastAPI dependencies that identify the user who sends a request.

They are in the users feature, because a token is good only while its user exists and has the
same token version, and that needs the database. ``core`` imports no feature, so it cannot ask.
"""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.config import get_auth_settings
from engram.core.database import get_session
from engram.core.security import InvalidAccessTokenError, decode_access_token
from engram.features.users.models import User
from engram.features.users.service import get_user

# The Authorize button of the interactive documentation sends the form to the login endpoint.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


def _refused() -> HTTPException:
    """Build the answer for every token that is not accepted."""
    return HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="The token is invalid or has expired",
        headers={"WWW-Authenticate": "Bearer"},
    )


async def get_current_user(
    token: Annotated[str, Depends(oauth2_scheme)],
    session: Annotated[AsyncSession, Depends(get_session)],
) -> User:
    """Get the user who sent the request.

    Parameters
    ----------
    token : str
        The bearer token from the header ``Authorization``, read by ``oauth2_scheme``.
    session : AsyncSession
        The database session of the request.

    Returns
    -------
    User
        The user of the token.

    Raises
    ------
    fastapi.HTTPException
        With status 401 and the header ``WWW-Authenticate: Bearer`` if the token is invalid, if
        its user was deleted, or if the password was changed after the token was issued. A
        missing header is answered in the same way by ``oauth2_scheme``.
    """
    try:
        claims = decode_access_token(token, get_auth_settings())
    except InvalidAccessTokenError as error:
        raise _refused() from error
    user = await get_user(session, claims.user_id)
    if user is None or user.token_version != claims.version:
        raise _refused()
    return user


async def get_current_user_id(user: Annotated[User, Depends(get_current_user)]) -> UUID:
    """Get the id of the user who sent the request.

    Most features need only the id, for example as the owner of a deck. With this dependency they
    do not see the model ``User``.

    Parameters
    ----------
    user : User
        The user of the token, supplied by ``get_current_user``.

    Returns
    -------
    UUID
        The id of the user.
    """
    return user.id
