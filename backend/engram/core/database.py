"""Create the asynchronous database engine and give a session to each request.

The engine and the session factory are created once, in the lifespan of the application, and are
kept in ``app.state``. This module keeps no global state.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from fastapi import Request
from sqlalchemy import URL
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

if TYPE_CHECKING:
    from collections.abc import AsyncIterator

    from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

    from engram.core.config import DatabaseSettings


def create_engine(settings: DatabaseSettings) -> AsyncEngine:
    """Create the asynchronous engine for PostgreSQL.

    The URL is built from its parts, so a special character in the password, such as ``@`` or
    ``/``, is escaped correctly. The engine opens no connection until the first query. With
    ``pool_pre_ping`` a connection is tested before use, so a connection that the server closed
    is replaced.

    Parameters
    ----------
    settings : DatabaseSettings
        The host, the port, the database name and the credentials.

    Returns
    -------
    AsyncEngine
        The engine that uses the ``asyncpg`` driver.
    """
    url = URL.create(
        drivername="postgresql+asyncpg",
        username=settings.user,
        password=settings.password.get_secret_value(),
        host=settings.host,
        port=settings.port,
        database=settings.name,
    )
    return create_async_engine(url, pool_pre_ping=True)


def create_sessionmaker(engine: AsyncEngine) -> async_sessionmaker[AsyncSession]:
    """Create the factory of database sessions.

    ``expire_on_commit`` is false, because an expired object would load its fields again at the
    next access, and an asynchronous session cannot do that implicitly.

    Parameters
    ----------
    engine : AsyncEngine
        The engine that the sessions use.

    Returns
    -------
    async_sessionmaker[AsyncSession]
        The factory. Calling it gives a new session.
    """
    return async_sessionmaker(engine, expire_on_commit=False)


async def get_session(request: Request) -> AsyncIterator[AsyncSession]:
    """Give one database session to a request, as a FastAPI dependency.

    The session is closed when the request ends. The dependency never commits, so the code that
    changes data must call ``await session.commit()`` itself.

    Parameters
    ----------
    request : Request
        The current request. The factory is read from ``request.app.state.sessionmaker``.

    Yields
    ------
    AsyncSession
        A new session for this request.
    """
    sessionmaker: async_sessionmaker[AsyncSession] = request.app.state.sessionmaker
    async with sessionmaker() as session:
        yield session
