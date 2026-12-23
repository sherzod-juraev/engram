"""Provide a database session and an HTTP client that undo everything they write.

Every test runs in one transaction on one connection, and the transaction is rolled back at the
end, so the tests leave no row in the database. The tables must exist, so the migrations are
applied first (``nox -s migrations``), as the continuous integration does.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import TYPE_CHECKING

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.config import get_database_settings
from engram.core.database import create_engine, get_session
from engram.features.legal.service import current_version
from engram.main import app
from tests.helpers import PASSWORD, new_email

if TYPE_CHECKING:
    from collections.abc import AsyncIterator

    from sqlalchemy.ext.asyncio import AsyncConnection


@pytest.fixture
async def connection() -> AsyncIterator[AsyncConnection]:
    """Open a connection with an outer transaction that is rolled back at the end."""
    engine = create_engine(get_database_settings())
    try:
        async with engine.connect() as conn:
            transaction = await conn.begin()
            try:
                yield conn
            finally:
                await transaction.rollback()
    finally:
        await engine.dispose()


@pytest.fixture
async def session(connection: AsyncConnection) -> AsyncIterator[AsyncSession]:
    """Give a session bound to the connection.

    The mode ``create_savepoint`` makes ``session.commit()`` and ``session.rollback()`` act on a
    savepoint inside the outer transaction. The code under test can commit and roll back as in
    production, and the outer transaction still undoes everything.
    """
    async with AsyncSession(
        bind=connection, join_transaction_mode="create_savepoint", expire_on_commit=False
    ) as session:
        yield session


@pytest.fixture
async def client(session: AsyncSession) -> AsyncIterator[AsyncClient]:
    """Give an HTTP client of the application that uses the session of the test."""

    async def override_get_session() -> AsyncSession:
        return session

    app.dependency_overrides[get_session] = override_get_session
    try:
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            yield client
    finally:
        app.dependency_overrides.clear()


@dataclass(frozen=True)
class Account:
    """A registered user and the header that authenticates its requests.

    Attributes
    ----------
    id : str
        The id of the user, as the text that the API gives.
    headers : dict[str, str]
        The header ``Authorization`` with the access token of the user.
    """

    id: str
    headers: dict[str, str]


async def _register_and_login(client: AsyncClient) -> Account:
    """Register a new user through the API and log in, as a real client does."""
    email = new_email()
    body = {"email": email, "password": PASSWORD, "terms_version": current_version()}
    registered = await client.post("/auth/register", json=body)
    logged_in = await client.post("/auth/login", data={"username": email, "password": PASSWORD})
    token = logged_in.json()["access_token"]
    return Account(id=registered.json()["id"], headers={"Authorization": f"Bearer {token}"})


@pytest.fixture
async def alice(client: AsyncClient) -> Account:
    """Give a registered user. Together with ``bob`` it tests that users are kept apart."""
    return await _register_and_login(client)


@pytest.fixture
async def bob(client: AsyncClient) -> Account:
    """Give a second registered user, who must not reach the data of ``alice``."""
    return await _register_and_login(client)
