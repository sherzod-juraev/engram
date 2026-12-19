"""Test the connection to a real PostgreSQL server.

These tests need the server that ``config.toml`` (or the file named by ``ENGRAM_CONFIG``)
describes. The continuous integration starts such a server as a service container.
"""

from __future__ import annotations

import pytest
from sqlalchemy import text

from engram.core.config import get_database_settings
from engram.core.database import create_engine, create_sessionmaker

# The tests are coroutines, so the anyio plugin of pytest runs them in an event loop.
pytestmark = pytest.mark.anyio


async def test_engine_executes_a_statement() -> None:
    """The engine connects with the configured settings and runs ``SELECT 1``."""
    engine = create_engine(get_database_settings())
    try:
        async with engine.connect() as connection:
            result = await connection.execute(text("SELECT 1"))
            assert result.scalar_one() == 1
    finally:
        await engine.dispose()


async def test_session_executes_a_statement() -> None:
    """A session from the sessionmaker runs a statement on the same server."""
    engine = create_engine(get_database_settings())
    try:
        async with create_sessionmaker(engine)() as session:
            result = await session.execute(text("SELECT 1"))
            assert result.scalar_one() == 1
    finally:
        await engine.dispose()
