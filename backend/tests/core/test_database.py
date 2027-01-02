from __future__ import annotations

from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy import (
    CheckConstraint,
    Column,
    DateTime,
    ForeignKey,
    Index,
    Integer,
    MetaData,
    String,
    Table,
    UniqueConstraint,
    Uuid,
)
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker
from sqlalchemy.orm import DeclarativeBase
from sqlalchemy.schema import CreateIndex, CreateTable

from engram.core.config import DatabaseSettings
from engram.core.database import (
    NAMING_CONVENTION,
    Base,
    CreatedAtMixin,
    UUIDPrimaryKeyMixin,
    create_engine,
    create_sessionmaker,
    get_session,
)


def make_settings(password: str = "secret-password") -> DatabaseSettings:
    return DatabaseSettings(
        host="db.example.com",
        port=5433,
        name="engram_db",
        user="engram_user",
        password=SecretStr(password),
    )


def test_engine_uses_the_asyncpg_driver_and_the_settings() -> None:
    engine = create_engine(make_settings())

    assert isinstance(engine, AsyncEngine)
    assert engine.url.drivername == "postgresql+asyncpg"
    assert engine.url.host == "db.example.com"
    assert engine.url.port == 5433
    assert engine.url.database == "engram_db"
    assert engine.url.username == "engram_user"


def test_engine_url_keeps_a_password_with_special_characters() -> None:
    engine = create_engine(make_settings("p@ss/word:1"))

    assert engine.url.password == "p@ss/word:1"


def test_engine_url_hides_the_password_in_text() -> None:
    engine = create_engine(make_settings())

    assert "secret-password" not in str(engine.url)
    assert "secret-password" not in repr(engine.url)


def test_sessionmaker_gives_sessions_that_keep_their_data_after_commit() -> None:
    sessionmaker = create_sessionmaker(create_engine(make_settings()))

    session = sessionmaker()

    assert isinstance(sessionmaker, async_sessionmaker)
    assert isinstance(session, AsyncSession)
    assert session.sync_session.expire_on_commit is False


def test_get_session_gives_a_new_session_to_each_request() -> None:
    app = FastAPI()
    app.state.sessionmaker = create_sessionmaker(create_engine(make_settings()))
    seen: list[AsyncSession] = []

    @app.get("/probe")
    async def probe(session: AsyncSession = Depends(get_session)) -> dict[str, str]:
        seen.append(session)
        return {"type": type(session).__name__}

    client = TestClient(app)
    first = client.get("/probe")
    second = client.get("/probe")

    assert first.json() == {"type": "AsyncSession"}
    assert second.status_code == 200
    assert len(seen) == 2
    assert seen[0] is not seen[1]


def test_base_uses_the_naming_convention() -> None:
    assert Base.metadata.naming_convention == NAMING_CONVENTION


def test_naming_convention_names_the_keys_the_indexes_and_the_checks() -> None:
    metadata = MetaData(naming_convention=Base.metadata.naming_convention)
    users = Table(
        "users",
        metadata,
        Column("id", Integer, primary_key=True),
        Column("email", String(255), unique=True),
    )
    decks = Table(
        "decks",
        metadata,
        Column("id", Integer, primary_key=True),
        Column("owner_id", ForeignKey("users.id")),
        Column("title", String(100), index=True),
        CheckConstraint("title <> ''", name="title_not_empty"),
    )
    dialect = create_engine(make_settings()).dialect

    users_sql = str(CreateTable(users).compile(dialect=dialect))
    decks_sql = str(CreateTable(decks).compile(dialect=dialect))
    index_sql = str(CreateIndex(next(iter(decks.indexes))).compile(dialect=dialect))

    assert "CONSTRAINT pk_users PRIMARY KEY (id)" in users_sql
    assert "CONSTRAINT uq_users_email UNIQUE (email)" in users_sql
    assert "CONSTRAINT pk_decks PRIMARY KEY (id)" in decks_sql
    assert "CONSTRAINT fk_decks_owner_id_users FOREIGN KEY(owner_id)" in decks_sql
    assert "CONSTRAINT ck_decks_title_not_empty CHECK" in decks_sql
    assert "CREATE INDEX ix_decks_title ON decks (title)" in index_sql


def test_unique_constraint_over_several_columns_is_named_after_all_of_them() -> None:
    metadata = MetaData(naming_convention=Base.metadata.naming_convention)
    decks = Table(
        "decks",
        metadata,
        Column("owner_id", Integer),
        Column("title", String(100)),
        UniqueConstraint("owner_id", "title"),
    )
    dialect = create_engine(make_settings()).dialect

    decks_sql = str(CreateTable(decks).compile(dialect=dialect))

    assert "CONSTRAINT uq_decks_owner_id_title UNIQUE (owner_id, title)" in decks_sql


def test_index_over_several_columns_is_named_after_all_of_them() -> None:
    metadata = MetaData(naming_convention=Base.metadata.naming_convention)
    cards = Table(
        "cards",
        metadata,
        Column("deck_id", Integer, index=True),
        Column("due", Integer),
        Column("front", String(100)),
        Index(None, "deck_id", "due"),
        Index(None, "front"),
    )
    dialect = create_engine(make_settings()).dialect

    names = {index.name for index in cards.indexes}
    index_sql = {
        str(CreateIndex(index).compile(dialect=dialect)).strip() for index in cards.indexes
    }

    # An index over one column keeps its name, so the two indexes that start with `deck_id` differ.
    assert names == {"ix_cards_deck_id", "ix_cards_deck_id_due", "ix_cards_front"}
    assert "CREATE INDEX ix_cards_deck_id_due ON cards (deck_id, due)" in index_sql


class _OwnBase(DeclarativeBase):
    """A separate registry, so the models of these tests are not tables of the application."""


class _First(UUIDPrimaryKeyMixin, CreatedAtMixin, _OwnBase):
    __tablename__ = "first"


class _Second(UUIDPrimaryKeyMixin, CreatedAtMixin, _OwnBase):
    __tablename__ = "second"


def test_primary_key_mixin_gives_a_uuid_that_python_generates() -> None:
    column = _OwnBase.metadata.tables["first"].c.id

    assert column.primary_key
    assert isinstance(column.type, Uuid)
    assert column.default is not None
    assert column.default.is_callable
    assert column.server_default is None


def test_created_at_mixin_gives_a_moment_with_time_zone_that_the_database_sets() -> None:
    column = _OwnBase.metadata.tables["first"].c.created_at

    assert isinstance(column.type, DateTime)
    assert column.type.timezone
    assert not column.nullable
    assert column.server_default is not None


def test_every_model_gets_its_own_copy_of_the_columns_of_a_mixin() -> None:
    first = _OwnBase.metadata.tables["first"].c
    second = _OwnBase.metadata.tables["second"].c

    assert first.id is not second.id
    assert first.created_at is not second.created_at
