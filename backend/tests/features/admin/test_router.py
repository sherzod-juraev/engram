"""Test the administration of the accounts through the API."""

from __future__ import annotations

from datetime import UTC, datetime
from uuid import uuid4

import pytest
from sqlalchemy import func, select

from engram.core.config import get_auth_settings
from engram.features.admin.service import set_admin
from engram.features.cards.models import Card
from engram.features.decks.models import Deck
from engram.features.reviews.models import Review
from engram.features.settings.models import UserSettings
from engram.features.users.models import User
from engram.main import app
from tests.helpers import PASSWORD, new_email

pytestmark = pytest.mark.anyio


@pytest.fixture
async def admin(client, session, alice):
    """Give the account of ``alice`` with the admin role."""
    me = await client.get("/users/me", headers=alice.headers)
    await set_admin(session, me.json()["email"], is_admin=True)
    return alice


@pytest.fixture
def marker() -> str:
    """Give a text that only the accounts of one test contain."""
    return uuid4().hex[:12]


async def add(session, marker: str, name: str, *, first=None, last=None, day: int = 1) -> str:
    """Add an account whose email contains the marker, and give its email."""
    email = f"{name}.{marker}@example.com"
    session.add(
        User(
            email=email,
            password_hash="hash",
            first_name=first,
            last_name=last,
            created_at=datetime(2026, 1, day, tzinfo=UTC),
        )
    )
    await session.commit()
    return email


async def emails(client, admin, **query) -> list[str]:
    """Give the emails of the page that the query asks for."""
    response = await client.get("/admin/users", params=query, headers=admin.headers)
    assert response.status_code == 200, response.text
    return [item["email"] for item in response.json()["items"]]


async def test_every_admin_endpoint_refuses_other_users(client, bob) -> None:
    operations = [
        (method, path)
        for path, item in app.openapi()["paths"].items()
        if path.startswith("/admin")
        for method in item
    ]
    assert operations

    for method, path in operations:
        path = path.replace("{user_id}", str(uuid4()))
        assert (await client.request(method, path)).status_code == 401
        assert (await client.request(method, path, headers=bob.headers)).status_code == 403


async def test_a_revoked_role_stops_working_with_the_same_token(client, session, admin) -> None:
    me = await client.get("/users/me", headers=admin.headers)

    await set_admin(session, me.json()["email"], is_admin=False)

    assert (await client.get("/admin/users", headers=admin.headers)).status_code == 403


async def test_an_account_shows_only_these_fields(client, session, admin, marker) -> None:
    await add(session, marker, "ann", first="Ann", last="Lee")

    response = await client.get("/admin/users", params={"search": marker}, headers=admin.headers)

    assert set(response.json()["items"][0]) == {
        "id",
        "email",
        "first_name",
        "last_name",
        "created_at",
        "is_admin",
        "blocked_at",
        "block_reason",
    }


async def test_the_list_is_divided_into_pages(client, session, admin, marker) -> None:
    first = await add(session, marker, "a", day=1)
    second = await add(session, marker, "b", day=2)
    third = await add(session, marker, "c", day=3)

    response = await client.get(
        "/admin/users", params={"search": marker, "page_size": 2}, headers=admin.headers
    )

    body = response.json()
    assert [item["email"] for item in body["items"]] == [third, second]
    assert (body["total"], body["total_pages"], body["next_page"]) == (3, 2, 2)
    assert await emails(client, admin, search=marker, page_size=2, page=2) == [first]


async def test_the_orders(client, session, admin, marker) -> None:
    zed = await add(session, marker, "1", first="Zed", day=1)
    amy = await add(session, marker, "2", first="amy", last="Young", day=2)
    nameless = await add(session, marker, "3", day=3)
    amy_adams = await add(session, marker, "4", first="Amy", last="adams", day=4)

    async def order(sort: str) -> list[str]:
        """Give the four accounts in one order."""
        return await emails(client, admin, search=marker, sort=sort)

    assert await order("newest") == [amy_adams, nameless, amy, zed]
    assert await order("oldest") == [zed, amy, nameless, amy_adams]
    assert await order("name_asc") == [amy_adams, amy, zed, nameless]
    assert await order("name_desc") == [zed, amy, amy_adams, nameless]


async def test_search_finds_a_name_and_ignores_case(client, session, admin, marker) -> None:
    ann = await add(session, marker, "x", first=f"Ann{marker}", last="Lee")

    assert await emails(client, admin, search=f"ANN{marker}") == [ann]
    assert await emails(client, admin, search=f"  ann{marker} le  ") == [ann]
    assert await emails(client, admin, search=ann.upper()) == [ann]


@pytest.mark.parametrize("sign", ["%", "_"])
async def test_search_takes_a_wildcard_literally(client, session, admin, marker, sign) -> None:
    literal = await add(session, marker, "x", first=f"{marker}{sign}z")
    await add(session, marker, "y", first=f"{marker}qz")

    assert await emails(client, admin, search=f"{marker}{sign}z") == [literal]


@pytest.mark.parametrize(
    "query", [{"sort": "password_hash"}, {"page": 0}, {"page_size": 51}, {"search": "a" * 255}]
)
async def test_a_wrong_query_is_refused(client, admin, query) -> None:
    response = await client.get("/admin/users", params=query, headers=admin.headers)

    assert response.status_code == 422


async def test_an_admin_creates_an_account_while_the_registration_is_closed(
    client, session, admin, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings = get_auth_settings().model_copy(update={"registration_open": False})
    monkeypatch.setattr("engram.features.users.router.get_auth_settings", lambda: settings)
    email = new_email()
    body = {"email": email.upper(), "password": PASSWORD, "first_name": " Demo "}

    response = await client.post("/admin/users", json=body, headers=admin.headers)

    assert response.status_code == 201, response.text
    created = response.json()
    assert (created["email"], created["first_name"], created["is_admin"]) == (email, "Demo", False)
    assert "password" not in created and "password_hash" not in created
    login = await client.post("/auth/login", data={"username": email, "password": PASSWORD})
    assert login.status_code == 200
    user = await session.scalar(select(User).where(User.email == email))
    assert (user.terms_version, user.terms_accepted_at) == (None, None)


async def test_a_taken_email_is_refused(client, admin) -> None:
    body = {"email": new_email(), "password": PASSWORD}
    await client.post("/admin/users", json=body, headers=admin.headers)

    response = await client.post("/admin/users", json=body, headers=admin.headers)

    assert response.status_code == 409


@pytest.mark.parametrize("extra", [{"is_admin": True}, {"password": "short"}])
async def test_a_wrong_account_is_refused(client, admin, extra) -> None:
    body = {"email": new_email(), "password": PASSWORD} | extra

    response = await client.post("/admin/users", json=body, headers=admin.headers)

    assert response.status_code == 422


async def rows(session) -> list[int]:
    """Count the rows of every table that holds data of an account."""
    return [
        await session.scalar(select(func.count()).select_from(model))
        for model in (User, Deck, Card, Review, UserSettings)
    ]


async def test_a_deleted_account_loses_its_data_and_its_token(client, session, admin, bob) -> None:
    before = await rows(session)
    headers = bob.headers
    deck = await client.post("/decks", json={"title": "Biology"}, headers=headers)
    card = await client.post(
        f"/decks/{deck.json()['id']}/cards", json={"front": "a", "back": "b"}, headers=headers
    )
    reviews = f"/cards/{card.json()['id']}/reviews"
    await client.post(reviews, json={"grade": "good"}, headers=headers)
    await client.patch("/settings", json={"theme": "dark"}, headers=headers)
    assert [now - old for now, old in zip(await rows(session), before, strict=True)] == [
        0,
        1,
        1,
        1,
        1,
    ]

    response = await client.delete(f"/admin/users/{bob.id}", headers=admin.headers)

    assert response.status_code == 204, response.text
    assert [now - old for now, old in zip(await rows(session), before, strict=True)] == [
        -1,
        0,
        0,
        0,
        0,
    ]
    assert (await client.get("/users/me", headers=headers)).status_code == 401


async def test_an_unknown_account_is_not_found(client, admin) -> None:
    response = await client.delete(f"/admin/users/{uuid4()}", headers=admin.headers)

    assert response.status_code == 404


async def test_an_admin_account_is_not_deleted(client, session, admin, bob) -> None:
    me = await client.get("/users/me", headers=bob.headers)
    await set_admin(session, me.json()["email"], is_admin=True)

    for account in (admin, bob):
        response = await client.delete(f"/admin/users/{account.id}", headers=admin.headers)
        assert response.status_code == 409
        assert (await client.get("/users/me", headers=account.headers)).status_code == 200


async def test_accounts_without_a_name_follow_their_email(client, session, admin, marker) -> None:
    second = await add(session, marker, "b")
    first = await add(session, marker, "a")

    for sort in ("name_asc", "name_desc"):
        assert await emails(client, admin, search=marker, sort=sort) == [first, second]


async def log_in(client, email: str, password: str = PASSWORD):
    """Send the login form."""
    return await client.post("/auth/login", data={"username": email, "password": password})


async def email_of(client, account) -> str:
    """Give the email of a registered account."""
    return str((await client.get("/users/me", headers=account.headers)).json()["email"])


async def test_a_block_ends_the_sessions_and_refuses_the_login(client, admin, bob) -> None:
    email = await email_of(client, bob)

    response = await client.put(
        f"/admin/users/{bob.id}/block", json={"reason": "  Spam  "}, headers=admin.headers
    )

    assert response.status_code == 200, response.text
    assert response.json()["block_reason"] == "Spam"
    assert response.json()["blocked_at"] is not None
    assert (await client.get("/users/me", headers=bob.headers)).status_code == 401
    refused = await log_in(client, email)
    assert refused.status_code == 403
    assert refused.json()["detail"] == "The account is blocked. Reason: Spam"


async def test_a_wrong_password_does_not_show_a_block(client, admin, bob) -> None:
    email = await email_of(client, bob)
    await client.put(f"/admin/users/{bob.id}/block", json={"reason": "Spam"}, headers=admin.headers)

    response = await log_in(client, email, "another password")

    assert response.status_code == 401
    assert response.json()["detail"] == "The email or the password is wrong"


async def test_an_unblocked_account_logs_in_but_old_tokens_stay_dead(client, admin, bob) -> None:
    email = await email_of(client, bob)
    path = f"/admin/users/{bob.id}/block"
    await client.put(path, json={"reason": "Spam"}, headers=admin.headers)

    response = await client.delete(path, headers=admin.headers)

    assert response.status_code == 200
    assert (response.json()["blocked_at"], response.json()["block_reason"]) == (None, None)
    assert (await client.get("/users/me", headers=bob.headers)).status_code == 401
    assert (await log_in(client, email)).status_code == 200


async def test_an_admin_account_is_not_blocked(client, admin) -> None:
    response = await client.put(
        f"/admin/users/{admin.id}/block", json={"reason": "Spam"}, headers=admin.headers
    )

    assert response.status_code == 409
    assert (await client.get("/users/me", headers=admin.headers)).status_code == 200


@pytest.mark.parametrize("method", ["PUT", "DELETE"])
async def test_the_block_of_an_unknown_account_is_not_found(client, admin, method) -> None:
    body = {"reason": "Spam"} if method == "PUT" else None

    response = await client.request(
        method, f"/admin/users/{uuid4()}/block", json=body, headers=admin.headers
    )

    assert response.status_code == 404


@pytest.mark.parametrize("reason", ["", "   ", "a" * 501, "a\x00b"])
async def test_a_wrong_reason_is_refused(client, admin, bob, reason) -> None:
    response = await client.put(
        f"/admin/users/{bob.id}/block", json={"reason": reason}, headers=admin.headers
    )

    assert response.status_code == 422
