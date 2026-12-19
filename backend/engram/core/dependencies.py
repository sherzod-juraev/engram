"""FastAPI dependencies that identify the user who sends a request."""

from __future__ import annotations

from typing import Annotated
from uuid import UUID

from fastapi import Depends, HTTPException, status
from fastapi.security import OAuth2PasswordBearer

from engram.core.config import get_auth_settings
from engram.core.security import InvalidAccessTokenError, decode_access_token

# The login endpoint arrives in the users feature. Until then, the Authorize button of the
# interactive documentation points to a path that does not exist yet.
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="/auth/login")


async def get_current_user_id(token: Annotated[str, Depends(oauth2_scheme)]) -> UUID:
    """Get the id of the user who sent the request.

    The id comes from the token alone, without a query to the database, so ``core`` needs no user
    model and a feature needs only the id, for example as the owner of a deck. The consequence is
    that a token stays valid until it expires, even if the user was deleted meanwhile.

    Parameters
    ----------
    token : str
        The bearer token from the header ``Authorization``, read by ``oauth2_scheme``.

    Returns
    -------
    UUID
        The id of the user.

    Raises
    ------
    fastapi.HTTPException
        With status 401 and the header ``WWW-Authenticate: Bearer`` if the token is invalid. A
        missing header is answered in the same way by ``oauth2_scheme``.
    """
    try:
        return decode_access_token(token, get_auth_settings())
    except InvalidAccessTokenError as error:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="The token is invalid or has expired",
            headers={"WWW-Authenticate": "Bearer"},
        ) from error
