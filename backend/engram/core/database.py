"""Create the database engine, give a session to each request and define the model classes.

The model classes are the base of every model and the mixins that give models their shared columns.

The engine and the session factory are created once, in the lifespan of the application, and are
kept in ``app.state``. Apart from the registry of the tables in ``Base.metadata``, this module
keeps no global state.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import TYPE_CHECKING

from fastapi import Request
from sqlalchemy import URL, DateTime, MetaData, func
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column

if TYPE_CHECKING:
    from collections.abc import AsyncIterator

    from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession

    from engram.core.config import DatabaseSettings

# The names of the keys and the indexes. Without a convention PostgreSQL chooses the names, and a
# later migration cannot refer to a constraint by a name that it does not know. The patterns `uq`
# and `ix` use `column_0_N_name`, which joins the names of all the columns, so a constraint or an
# index over two columns is not named after the first one only. Two indexes that start with the
# same column would get the same name otherwise. For one column the name is the same as before.
NAMING_CONVENTION = {
    "ix": "ix_%(table_name)s_%(column_0_N_name)s",
    "uq": "uq_%(table_name)s_%(column_0_N_name)s",
    "ck": "ck_%(table_name)s_%(constraint_name)s",
    "fk": "fk_%(table_name)s_%(column_0_name)s_%(referred_table_name)s",
    "pk": "pk_%(table_name)s",
}


class Base(DeclarativeBase):
    """The parent class of every database model.

    All the models share the ``metadata`` of this class. Alembic reads the tables from it, and its
    naming convention gives the same kind of name to the constraints and the indexes of every
    table. A feature defines a model as a subclass, for example ``class User(Base)``.

    Attributes
    ----------
    metadata : MetaData
        The registry of all the tables, created with ``NAMING_CONVENTION``.
    """

    metadata = MetaData(naming_convention=NAMING_CONVENTION)


class UUIDPrimaryKeyMixin:
    """Give a model a UUID primary key that Python generates.

    A mixin is not a model and has no table. SQLAlchemy copies its column into the table of every
    model that lists it, for example ``class Deck(UUIDPrimaryKeyMixin, Base)``.

    Attributes
    ----------
    id : uuid.UUID
        The primary key. Python generates it, so no migration depends on a function of PostgreSQL.
    """

    id: Mapped[uuid.UUID] = mapped_column(primary_key=True, default=uuid.uuid4)


class CreatedAtMixin:
    """Give a model the moment of its creation, which the database sets.

    Attributes
    ----------
    created_at : datetime
        The moment of the creation, with time zone. The database sets it.
    """

    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), server_default=func.now())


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
