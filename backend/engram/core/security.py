"""Hash passwords and create and check access tokens.

A password is stored only as an Argon2id hash. An access token is a signed JWT, and its subject
is the id of the user. The module knows no database and no user model.
"""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING
from uuid import UUID

import jwt
from argon2 import PasswordHasher
from argon2.exceptions import VerifyMismatchError
from starlette.concurrency import run_in_threadpool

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
    user_id: UUID, settings: AuthSettings, *, now: datetime | None = None
) -> str:
    """Create a signed access token for a user.

    Parameters
    ----------
    user_id : UUID
        The id of the user. It becomes the claim ``sub``.
    settings : AuthSettings
        The key, the algorithm and the lifetime of the token.
    now : datetime, optional
        The time of issue, which must be timezone-aware. The default is the current time. A test
        passes a time in the past to get an expired token.

    Returns
    -------
    str
        The encoded token with the claims ``sub``, ``iat`` and ``exp``.
    """
    issued_at = now or datetime.now(UTC)
    claims = {
        "sub": str(user_id),
        "iat": issued_at,
        "exp": issued_at + timedelta(minutes=settings.access_token_expire_minutes),
    }
    return jwt.encode(claims, settings.secret_key.get_secret_value(), algorithm=settings.algorithm)


def decode_access_token(token: str, settings: AuthSettings) -> UUID:
    """Check an access token and return the id of its user.

    Parameters
    ----------
    token : str
        The encoded token.
    settings : AuthSettings
        The key and the algorithm that the token must have been signed with.

    Returns
    -------
    UUID
        The id of the user, from the claim ``sub``.

    Raises
    ------
    InvalidAccessTokenError
        If the signature is wrong, the token is expired or malformed, the claim ``exp`` or
        ``sub`` is missing, or ``sub`` is not a UUID.
    """
    try:
        claims = jwt.decode(
            token,
            settings.secret_key.get_secret_value(),
            # The algorithm comes from the settings, never from the header of the token.
            algorithms=[settings.algorithm],
            options={"require": ["exp", "sub"]},
        )
        return UUID(claims["sub"])
    except (jwt.PyJWTError, ValueError) as error:
        raise InvalidAccessTokenError from error
