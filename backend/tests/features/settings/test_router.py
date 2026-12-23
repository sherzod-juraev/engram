"""Test the endpoints of the settings."""

from __future__ import annotations

from typing import TYPE_CHECKING

import pytest

if TYPE_CHECKING:
    from httpx import AsyncClient

    from tests.features.conftest import Account

pytestmark = pytest.mark.anyio

DEFAULTS = {"theme": "system", "accent": "indigo", "animations": "system"}


async def test_change_read_and_reset(client: AsyncClient, alice: Account) -> None:
    """The whole contract: the defaults, a partial change and the reset."""
    assert (await client.get("/settings", headers=alice.headers)).json() == DEFAULTS

    changed = await client.patch("/settings", headers=alice.headers, json={"theme": "dark"})

    assert changed.status_code == 200
    assert changed.json() == DEFAULTS | {"theme": "dark"}
    assert (await client.get("/settings", headers=alice.headers)).json() == changed.json()

    reset = await client.delete("/settings", headers=alice.headers)

    assert reset.status_code == 200
    assert reset.json() == DEFAULTS
    assert (await client.get("/settings", headers=alice.headers)).json() == DEFAULTS


async def test_users_do_not_share_settings(
    client: AsyncClient, alice: Account, bob: Account
) -> None:
    """A change of one user is not seen by another."""
    await client.patch("/settings", headers=alice.headers, json={"accent": "amber"})

    assert (await client.get("/settings", headers=bob.headers)).json() == DEFAULTS


@pytest.mark.parametrize(
    "body",
    [{"theme": "blue"}, {"accent": "red"}, {"animations": "on"}, {"font": "large"}],
)
async def test_an_unknown_field_or_value_is_refused(
    client: AsyncClient, alice: Account, body: dict[str, str]
) -> None:
    """The answer is 422, and nothing is stored."""
    response = await client.patch("/settings", headers=alice.headers, json=body)

    assert response.status_code == 422
    assert (await client.get("/settings", headers=alice.headers)).json() == DEFAULTS


@pytest.mark.parametrize("method", ["GET", "PATCH", "DELETE"])
async def test_a_token_is_needed(client: AsyncClient, method: str) -> None:
    """Without a token the answer is 401."""
    body: dict[str, str] | None = {} if method == "PATCH" else None

    assert (await client.request(method, "/settings", json=body)).status_code == 401
