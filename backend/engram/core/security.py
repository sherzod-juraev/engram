"""Hash passwords and create and check access tokens.

A password is stored only as an Argon2id hash. An access token is a signed JWT, and its subject
is the id of the user, and the claim ``ver`` is the version of the tokens of that user. The
module knows no database and no user model.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING, NamedTuple
from uuid import UUID

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from fastapi.concurrency import run_in_threadpool

if TYPE_CHECKING:
    from engram.core.config import AuthSettings

# One hasher for the whole application. It uses the default Argon2id parameters of the library.
_hasher = PasswordHasher()


class InvalidAccessTokenError(Exception):
    """An access token is not valid.

    The token may be expired, signed with another key or algorithm, malformed, or without a
    required claim. The cause of the failure is kept in ``__cause__`` for the logs, but the caller
    answers every case in the same way.
    """


class TokenClaims(NamedTuple):
    """What a valid access token says.

    Attributes
    ----------
    user_id : UUID
        The id of the user, from the claim ``sub``.
    version : int
        The version of the tokens of the user when this token was issued, from the claim ``ver``.
    """

    user_id: UUID
    version: int


async def hash_password(password: str) -> str:
    """Hash a password with Argon2id.

    Hashing is slow and uses much memory on purpose, so it runs in a thread pool. In the event
    loop it would block every other request.

    Parameters
    ----------
    password : str
        The password in plain text.

    Returns
    -------
    str
        The encoded hash. It holds the algorithm, its parameters, a random salt and the hash, so
        two hashes of the same password differ.
    """
    return await run_in_threadpool(_hasher.hash, password)


async def verify_password(password: str, password_hash: str) -> bool:
    """Check a password against a stored hash.

    The check runs in a thread pool, for the same reason as ``hash_password``.

    Parameters
    ----------
    password : str
        The password in plain text.
    password_hash : str
        The hash that ``hash_password`` returned.

    Returns
    -------
    bool
        ``True`` if the password matches, ``False`` if it does not.

    Raises
    ------
    argon2.exceptions.InvalidHashError
        If ``password_hash`` is not a valid hash. This is a damaged record, not a wrong password,
        so it is not hidden.
    """
    try:
        return await run_in_threadpool(_hasher.verify, password_hash, password)
    except VerifyMismatchError:
        return False


def create_access_token(
    user_id: UUID, version: int, settings: AuthSettings, *, now: datetime | None = None
) -> str:
    """Create a signed access token for a user.

    Parameters
    ----------
    user_id : UUID
        The id of the user. It becomes the claim ``sub``.
    version : int
        The current version of the tokens of the user. It becomes the claim ``ver``.
    settings : AuthSettings
        The key, the algorithm and the lifetime of the token.
    now : datetime, optional
        The time of issue, which must be timezone-aware. The default is the current time. A test
        passes a time in the past to get an expired token.

    Returns
    -------
    str
        The encoded token with the claims ``sub``, ``ver``, ``iat`` and ``exp``.
    """
    issued_at = now or datetime.now(UTC)
    claims = {
        "sub": str(user_id),
        "ver": version,
        "iat": issued_at,
        "exp": issued_at + timedelta(minutes=settings.access_token_expire_minutes),
    }
    return jwt.encode(claims, settings.secret_key.get_secret_value(), algorithm=settings.algorithm)


def decode_access_token(token: str, settings: AuthSettings) -> TokenClaims:
    """Check an access token and return what it says.

    Parameters
    ----------
    token : str
        The encoded token.
    settings : AuthSettings
        The key and the algorithm that the token must have been signed with.

    Returns
    -------
    TokenClaims
        The id of the user and the version of the token. A token without ``ver``, issued before
        the versions existed, has the version 0, so that its user stays logged in. Whether the
        version is still current is not checked here, because that needs the database.

    Raises
    ------
    InvalidAccessTokenError
        If the signature is wrong, the token is expired or malformed, the claim ``exp`` or
        ``sub`` is missing, ``sub`` is not a UUID, or ``ver`` is not a whole number.
    """
    try:
        claims = jwt.decode(
            token,
            settings.secret_key.get_secret_value(),
            # The algorithm comes from the settings, never from the header of the token.
            algorithms=[settings.algorithm],
            options={"require": ["exp", "sub"]},
        )
        version = claims.get("ver", 0)
        if type(version) is not int:
            raise InvalidAccessTokenError
        return TokenClaims(UUID(claims["sub"]), version)
    except (jwt.PyJWTError, ValueError) as error:
        raise InvalidAccessTokenError from error
