"""Test the endpoints of the users feature through HTTP, against a real database."""

from __future__ import annotations

import pytest
from fastapi import status
from sqlalchemy import delete, select

from engram.core.config import get_auth_settings
from engram.core.security import decode_access_token
from engram.features.legal.service import current_version
from engram.features.users.models import User
from tests.helpers import PASSWORD, new_email

pytestmark = pytest.mark.anyio


async def register(client, email: str, password: str = PASSWORD):
    """Send a registration request."""
    body = {"email": email, "password": password, "terms_version": current_version()}
    return await client.post("/auth/register", json=body)


async def login(client, email: str, password: str = PASSWORD):
    """Send a login request as the OAuth2 form, whose field ``username`` holds the email."""
    return await client.post("/auth/login", data={"username": email, "password": password})


async def test_register_creates_a_user_without_the_hash(client) -> None:
    """The answer is 201 and shows the id, the email and the empty names."""
    email = new_email()

    response = await register(client, email)

    assert response.status_code == status.HTTP_201_CREATED
    assert set(response.json()) == {"id", "email", "first_name", "last_name", "is_admin"}
    assert response.json()["is_admin"] is False
    assert response.json()["email"] == email
    assert "argon2" not in response.text


async def test_register_records_the_accepted_version_and_the_time(client, session) -> None:
    """The row holds the version of the request and a time of acceptance."""
    email = new_email()

    await register(client, email)

    user = await session.scalar(select(User).where(User.email == email))
    assert user.terms_version == current_version()
    assert user.terms_accepted_at is not None


@pytest.mark.parametrize(
    "change",
    [{}, {"terms_version": "2000-01-01"}],
    ids=["missing", "outdated"],
)
async def test_register_refuses_a_request_without_the_current_terms(
    client, session, change: dict[str, str]
) -> None:
    """The answer is 422, names the field and stores no user."""
    email = new_email()

    response = await client.post(
        "/auth/register", json={"email": email, "password": PASSWORD, **change}
    )

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT
    assert response.json()["detail"][0]["loc"] == ["body", "terms_version"]
    assert await session.scalar(select(User).where(User.email == email)) is None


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
    body = {
        "email": new_email(),
        "password": PASSWORD,
        "terms_version": current_version(),
        "is_admin": True,
    }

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
    assert str(decode_access_token(token, get_auth_settings()).user_id) == user_id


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
    assert set(response.json()) == {"id", "email", "first_name", "last_name", "is_admin"}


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
    """A token is refused when its user does not exist."""
    email = new_email()
    user_id = (await register(client, email)).json()["id"]
    token = (await login(client, email)).json()["access_token"]
    await session.execute(delete(User).where(User.id == user_id))

    response = await client.get("/users/me", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


async def sign_in(client) -> dict[str, str]:
    """Register a new user and return the header that identifies it."""
    email = new_email()
    await register(client, email)
    token = (await login(client, email)).json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


async def change(client, headers: dict[str, str], body: dict[str, str | None]):
    """Send a request that changes the current user."""
    return await client.patch("/users/me", headers=headers, json=body)


async def test_a_new_user_has_no_names(client) -> None:
    """Registration does not ask for a name."""
    headers = await sign_in(client)

    body = (await client.get("/users/me", headers=headers)).json()

    assert (body["first_name"], body["last_name"]) == (None, None)


async def test_change_me_stores_the_trimmed_names(client) -> None:
    """The names are stored without the outer whitespace, with apostrophes and any alphabet."""
    headers = await sign_in(client)

    response = await change(client, headers, {"first_name": "  O'g'iloy ", "last_name": "Юсупова"})

    assert response.status_code == status.HTTP_200_OK
    body = (await client.get("/users/me", headers=headers)).json()
    assert (body["first_name"], body["last_name"]) == ("O'g'iloy", "Юсупова")


@pytest.mark.parametrize("empty", [None, "", "   "])
async def test_change_me_keeps_a_missing_name_and_removes_an_empty_one(client, empty) -> None:
    """A field that is not sent stays, and an empty value removes the name."""
    headers = await sign_in(client)
    await change(client, headers, {"first_name": "Ada", "last_name": "Lovelace"})

    body = (await change(client, headers, {"last_name": empty})).json()

    assert (body["first_name"], body["last_name"]) == ("Ada", None)


@pytest.mark.parametrize(
    "body",
    [{"first_name": "a" * 101}, {"last_name": "a\x00b"}, {"email": "other@example.com"}],
    ids=["too long", "null character", "unknown field"],
)
async def test_change_me_refuses_invalid_input(client, body: dict[str, str | None]) -> None:
    """The answer is 422, and the email cannot be changed here."""
    headers = await sign_in(client)

    response = await change(client, headers, body)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


async def test_change_me_refuses_a_missing_token_and_a_deleted_user(client, session) -> None:
    """The answer is 401 in both cases."""
    missing = await change(client, {}, {"first_name": "Ada"})
    headers = await sign_in(client)
    user_id = (await client.get("/users/me", headers=headers)).json()["id"]
    await session.execute(delete(User).where(User.id == user_id))

    deleted = await change(client, headers, {"first_name": "Ada"})

    assert missing.status_code == status.HTTP_401_UNAUTHORIZED
    assert deleted.status_code == status.HTTP_401_UNAUTHORIZED


async def account(client) -> tuple[str, dict[str, str]]:
    """Register a new user and return the email and the header that identifies it."""
    email = new_email()
    await register(client, email)
    token = (await login(client, email)).json()["access_token"]
    return email, {"Authorization": f"Bearer {token}"}


async def put(client, headers: dict[str, str], name: str, body: dict[str, str]):
    """Send a request that changes the email or the password."""
    return await client.put(f"/users/me/{name}", headers=headers, json=body)


async def test_change_password_ends_the_old_tokens_and_gives_a_new_one(client) -> None:
    """Every earlier token is refused, the returned one works, and so does the new password."""
    email, headers = await account(client)
    other = (await login(client, email)).json()["access_token"]
    body = {"current_password": PASSWORD, "new_password": "another good password"}

    response = await put(client, headers, "password", body)

    assert response.status_code == status.HTTP_200_OK
    new = {"Authorization": f"Bearer {response.json()['access_token']}"}
    for old in (headers, {"Authorization": f"Bearer {other}"}):
        refused = await client.get("/users/me", headers=old)
        assert refused.status_code == status.HTTP_401_UNAUTHORIZED
    assert (await client.get("/decks", headers=headers)).status_code == status.HTTP_401_UNAUTHORIZED
    assert (await client.get("/users/me", headers=new)).status_code == status.HTTP_200_OK
    assert (await login(client, email)).status_code == status.HTTP_401_UNAUTHORIZED
    changed = await login(client, email, "another good password")
    assert changed.status_code == status.HTTP_200_OK


async def test_change_email_moves_the_login_and_keeps_the_token(client) -> None:
    """The new address is stored in lowercase, and the old one does not work any more."""
    email, headers = await account(client)
    new = new_email()
    body = {"new_email": new.upper(), "current_password": PASSWORD}

    response = await put(client, headers, "email", body)

    assert response.status_code == status.HTTP_200_OK
    assert response.json()["email"] == new
    assert (await client.get("/users/me", headers=headers)).status_code == status.HTTP_200_OK
    assert (await login(client, new)).status_code == status.HTTP_200_OK
    assert (await login(client, email)).status_code == status.HTTP_401_UNAUTHORIZED


async def test_change_email_refuses_the_email_of_another_account(client) -> None:
    """The answer is 409, also for another spelling of the address."""
    taken, _ = await account(client)
    _, headers = await account(client)
    body = {"new_email": taken.upper(), "current_password": PASSWORD}

    response = await put(client, headers, "email", body)

    assert response.status_code == status.HTTP_409_CONFLICT


@pytest.mark.parametrize(
    ("name", "body"),
    [
        ("email", {"new_email": "new@example.com"}),
        ("password", {"new_password": "another good password"}),
    ],
)
async def test_a_change_with_a_wrong_password_changes_nothing(
    client, name: str, body: dict[str, str]
) -> None:
    """The answer is 422 on the field, not 401, and the account stays as it was."""
    email, headers = await account(client)

    response = await put(client, headers, name, {**body, "current_password": "wrong password"})

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT
    assert response.json()["detail"][0]["loc"] == ["body", "current_password"]
    assert (await client.get("/users/me", headers=headers)).json()["email"] == email
    assert (await login(client, email)).status_code == status.HTTP_200_OK


@pytest.mark.parametrize(
    ("name", "body"),
    [
        ("email", {"new_email": "not-an-email", "current_password": PASSWORD}),
        ("password", {"new_password": "short", "current_password": PASSWORD}),
        ("password", {"new_password": "another good password"}),
    ],
    ids=["invalid email", "short password", "no current password"],
)
async def test_a_change_refuses_invalid_input(client, name: str, body: dict[str, str]) -> None:
    """The answer is 422."""
    _, headers = await account(client)

    response = await put(client, headers, name, body)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


async def test_registration_cannot_ask_for_the_admin_role(client) -> None:
    """The extra field is refused, so no account is created."""
    email = new_email()
    body = {
        "email": email,
        "password": PASSWORD,
        "terms_version": current_version(),
        "is_admin": True,
    }

    response = await client.post("/auth/register", json=body)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT
    assert (await login(client, email)).status_code == status.HTTP_401_UNAUTHORIZED


async def test_a_user_cannot_grant_the_admin_role_to_the_own_account(client, alice) -> None:
    """The change of the names refuses the field."""
    response = await client.patch("/users/me", json={"is_admin": True}, headers=alice.headers)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT
    me = await client.get("/users/me", headers=alice.headers)
    assert me.json()["is_admin"] is False


@pytest.fixture
def closed_registration(monkeypatch: pytest.MonkeyPatch) -> None:
    """Give the router the settings of the test with the registration closed."""
    settings = get_auth_settings().model_copy(update={"registration_open": False})
    monkeypatch.setattr("engram.features.users.router.get_auth_settings", lambda: settings)


async def test_registration_is_reported_open(client) -> None:
    response = await client.get("/auth/registration")

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {"open": True}


async def test_closed_registration_creates_no_account(client, session, closed_registration) -> None:
    email = new_email()

    response = await register(client, email)

    assert response.status_code == status.HTTP_403_FORBIDDEN
    assert await session.scalar(select(User).where(User.email == email)) is None
    assert (await client.get("/auth/registration")).json() == {"open": False}


async def test_closed_registration_does_not_stop_a_login(
    client, alice, monkeypatch: pytest.MonkeyPatch
) -> None:
    settings = get_auth_settings().model_copy(update={"registration_open": False})
    monkeypatch.setattr("engram.features.users.router.get_auth_settings", lambda: settings)

    response = await client.get("/users/me", headers=alice.headers)
    email = response.json()["email"]

    assert (await login(client, email)).status_code == status.HTTP_200_OK
