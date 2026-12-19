"""Test the endpoints of the users feature through HTTP, against a real database."""

from __future__ import annotations

import pytest
from fastapi import status
from sqlalchemy import delete

from engram.core.config import get_auth_settings
from engram.core.security import decode_access_token
from engram.features.users.models import User
from tests.helpers import PASSWORD, new_email

pytestmark = pytest.mark.anyio


async def register(client, email: str, password: str = PASSWORD):
    """Send a registration request."""
    return await client.post("/auth/register", json={"email": email, "password": password})


async def login(client, email: str, password: str = PASSWORD):
    """Send a login request as the OAuth2 form, whose field ``username`` holds the email."""
    return await client.post("/auth/login", data={"username": email, "password": password})


async def test_register_creates_a_user_without_the_hash(client) -> None:
    """The answer is 201 and shows only the id and the email."""
    email = new_email()

    response = await register(client, email)

    assert response.status_code == status.HTTP_201_CREATED
    assert set(response.json()) == {"id", "email"}
    assert response.json()["email"] == email
    assert "argon2" not in response.text


async def test_register_refuses_a_duplicate_email_in_any_case(client) -> None:
    """The answer is 409, also for another spelling of the same address."""
    email = new_email()
    await register(client, email)

    response = await register(client, email.upper())

    assert response.status_code == status.HTTP_409_CONFLICT


@pytest.mark.parametrize(
    ("email", "password"),
    [
        ("not-an-email", PASSWORD),
        ("valid@example.com", "short"),
        ("valid@example.com", "p" * 129),
    ],
    ids=["bad email", "short password", "long password"],
)
async def test_register_refuses_invalid_input(client, email: str, password: str) -> None:
    """The answer is 422 for a bad email, a short password and a long password."""
    response = await register(client, email, password)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


async def test_register_refuses_an_unknown_field(client) -> None:
    """The answer is 422, so a field such as ``is_admin`` is not ignored in silence."""
    body = {"email": new_email(), "password": PASSWORD, "is_admin": True}

    response = await client.post("/auth/register", json=body)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


async def test_login_gives_a_token_of_the_user(client) -> None:
    """The token belongs to the registered user, also if the email is typed in uppercase."""
    email = new_email()
    user_id = (await register(client, email)).json()["id"]

    response = await login(client, email.upper())

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["token_type"] == "bearer"
    token = response.json()["access_token"]
    assert str(decode_access_token(token, get_auth_settings())) == user_id


async def test_login_gives_the_same_answer_for_a_wrong_password_and_an_unknown_email(
    client,
) -> None:
    """The answer does not tell which of the two is wrong."""
    email = new_email()
    await register(client, email)

    wrong_password = await login(client, email, "another password")
    unknown_email = await login(client, new_email())

    assert wrong_password.status_code == status.HTTP_401_UNAUTHORIZED
    assert unknown_email.status_code == status.HTTP_401_UNAUTHORIZED
    assert wrong_password.json() == unknown_email.json()
    assert wrong_password.headers["WWW-Authenticate"] == "Bearer"


async def test_me_gives_the_current_user(client) -> None:
    """The token of a user opens ``/users/me``, which shows that user."""
    email = new_email()
    await register(client, email)
    token = (await login(client, email)).json()["access_token"]

    response = await client.get("/users/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["email"] == email
    assert set(response.json()) == {"id", "email"}


@pytest.mark.parametrize(
    "headers",
    [{}, {"Authorization": "Bearer not-a-token"}],
    ids=["no token", "invalid token"],
)
async def test_me_refuses_a_missing_or_invalid_token(client, headers: dict[str, str]) -> None:
    """The answer is 401 without a token and with a token that is not valid."""
    response = await client.get("/users/me", headers=headers)

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


async def test_me_refuses_the_token_of_a_deleted_user(client, session) -> None:
    """A token stays valid until it expires, but its user must still exist."""
    email = new_email()
    user_id = (await register(client, email)).json()["id"]
    token = (await login(client, email)).json()["access_token"]
    await session.execute(delete(User).where(User.id == user_id))

    response = await client.get("/users/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
