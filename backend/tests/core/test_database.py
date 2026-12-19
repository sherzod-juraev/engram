from __future__ import annotations

from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient
from pydantic import SecretStr
from sqlalchemy.ext.asyncio import AsyncEngine, AsyncSession, async_sessionmaker

from engram.core.config import DatabaseSettings
from engram.core.database import create_engine, create_sessionmaker, get_session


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
