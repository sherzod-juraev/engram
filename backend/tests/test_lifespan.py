from __future__ import annotations

from unittest.mock import AsyncMock, patch

import pytest
from fastapi.testclient import TestClient
from sqlalchemy.ext.asyncio import AsyncEngine, async_sessionmaker

from engram.main import app
from tests.helpers import DATABASE_TABLE


def test_lifespan_keeps_the_engine_and_the_sessionmaker_in_the_state(write_config) -> None:
    write_config()

    with TestClient(app) as client:
        assert isinstance(app.state.engine, AsyncEngine)
        assert isinstance(app.state.sessionmaker, async_sessionmaker)
        assert client.get("/health").status_code == 200


def test_lifespan_disposes_the_engine_when_the_application_stops(write_config) -> None:
    write_config()

    with patch.object(AsyncEngine, "dispose", new_callable=AsyncMock) as dispose:
        with TestClient(app):
            dispose.assert_not_awaited()

        dispose.assert_awaited_once()


def test_invalid_configuration_stops_the_application_at_start_up(write_config) -> None:
    write_config("[database]\nhost = 1\n")

    with pytest.raises(ValueError, match="validation error"):  # noqa: SIM117
        with TestClient(app):
            pass


def test_missing_auth_table_stops_the_application_at_start_up(write_config) -> None:
    write_config(DATABASE_TABLE)

    with pytest.raises(ValueError, match=r"The table \[auth\] is missing"):  # noqa: SIM117
        with TestClient(app):
            pass
