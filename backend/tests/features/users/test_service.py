"""Test the service functions of the users feature against a real database."""

from __future__ import annotations

import uuid

import pytest

from engram.features.legal.service import current_version
from engram.features.users.service import (
    EmailAlreadyRegisteredError,
    authenticate,
    create_user,
    get_user,
    normalize_email,
)
from tests.helpers import PASSWORD, new_email

pytestmark = pytest.mark.anyio


@pytest.mark.parametrize(
    ("email", "expected"),
    [
        ("user@example.com", "user@example.com"),
        ("User@Example.COM", "user@example.com"),
        ("  user@example.com\n", "user@example.com"),
    ],
)
def test_normalize_email(email: str, expected: str) -> None:
    """The email loses surrounding whitespace and is converted to lowercase."""
    assert normalize_email(email) == expected


async def test_create_user_stores_a_hash_and_not_the_password(session) -> None:
    """The stored value is an Argon2id hash that does not contain the password."""
    user = await create_user(session, new_email(), PASSWORD, current_version())

    assert user.password_hash.startswith("$argon2id$")
    assert PASSWORD not in user.password_hash


async def test_create_user_stores_the_email_in_lowercase(session) -> None:
    """The email is normalized before it is stored."""
    email = new_email()

    user = await create_user(session, f"  {email.upper()} ", PASSWORD, current_version())

    assert user.email == email


async def test_create_user_refuses_a_duplicate_in_any_case(session) -> None:
    """The same address in another case is the same email, and the first user is kept."""
    email = new_email()
    first_id = (await create_user(session, email, PASSWORD, current_version())).id

    with pytest.raises(EmailAlreadyRegisteredError):
        await create_user(session, email.upper(), PASSWORD, current_version())

    # The rollback expires the objects of the session, so the first user is loaded again. The
    # session can still be used, and the first user was not lost.
    first = await get_user(session, first_id)
    assert first is not None
    assert first.email == email


async def test_authenticate_accepts_the_right_password(session) -> None:
    """The user is returned for the right password, also with another spelling of the email."""
    email = new_email()
    user = await create_user(session, email, PASSWORD, current_version())

    assert await authenticate(session, email, PASSWORD) is user
    assert await authenticate(session, email.upper(), PASSWORD) is user


async def test_authenticate_refuses_a_wrong_password(session) -> None:
    """A wrong password gives ``None``."""
    email = new_email()
    await create_user(session, email, PASSWORD, current_version())

    assert await authenticate(session, email, "another password") is None


async def test_authenticate_refuses_an_unknown_email(session) -> None:
    """An unknown email gives ``None``, the same result as a wrong password."""
    assert await authenticate(session, new_email(), PASSWORD) is None


async def test_get_user_finds_a_user_by_id(session) -> None:
    """The user is found by id, and an unknown id gives ``None``."""
    user = await create_user(session, new_email(), PASSWORD, current_version())

    assert await get_user(session, user.id) is user
    assert await get_user(session, uuid.uuid4()) is None
