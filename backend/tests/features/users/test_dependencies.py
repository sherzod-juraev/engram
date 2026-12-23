"""Test the dependencies that identify the user of a request."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi import status

from engram.core.config import get_auth_settings
from engram.core.security import create_access_token

pytestmark = pytest.mark.anyio


async def ask(client, token: str | None):
    """Request the current user with a token."""
    headers = {} if token is None else {"Authorization": f"Bearer {token}"}
    return await client.get("/users/me", headers=headers)


@pytest.mark.parametrize("version", [0, 1])
async def test_the_version_of_the_token_must_be_the_one_of_the_user(
    client, alice, version: int
) -> None:
    """A new user has the version 0, so only that version is accepted."""
    token = create_access_token(alice.id, version, get_auth_settings())

    response = await ask(client, token)

    expected = status.HTTP_200_OK if version == 0 else status.HTTP_401_UNAUTHORIZED
    assert response.status_code == expected


async def test_every_refused_token_gets_the_same_answer(client, alice) -> None:
    """Missing, malformed, expired and unknown-user tokens are answered with 401 and Bearer."""
    settings = get_auth_settings()
    long_ago = datetime.now(UTC) - timedelta(days=1)
    tokens = [
        None,
        "not-a-token",
        create_access_token(alice.id, 0, settings, now=long_ago),
        create_access_token(uuid4(), 0, settings),
    ]

    for token in tokens:
        response = await ask(client, token)

        assert response.status_code == status.HTTP_401_UNAUTHORIZED
        assert response.headers["WWW-Authenticate"] == "Bearer"
