"""Provide a database session and an HTTP client that undo everything they write.

Every test runs in one transaction on one connection, and the transaction is rolled back at the
end, so the tests leave no row in the database. The tables must exist, so the migrations are
applied first (``nox -s migrations``), as the continuous integration does.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

import pytest
from httpx import ASGITransport, AsyncClient
from sqlalchemy.ext.asyncio import AsyncSession

from engram.core.config import get_database_settings
from engram.core.database import create_engine, get_session
from engram.main import app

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
