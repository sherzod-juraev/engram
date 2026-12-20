from __future__ import annotations

from unittest.mock import Mock

import pytest
from pydantic import ValidationError

from engram.core import config, startup
from engram.core.startup import check_startup
from tests.helpers import DATABASE_TABLE, auth_table, cors_table


def test_valid_file_passes(write_config) -> None:
    write_config()

    check_startup()


def test_missing_file_stops_the_start_up(tmp_path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ENGRAM_CONFIG", str(tmp_path / "missing.toml"))

    with pytest.raises(FileNotFoundError):
        check_startup()


def test_missing_auth_table_stops_the_start_up(write_config) -> None:
    write_config(DATABASE_TABLE)

    with pytest.raises(ValueError, match=r"The table \[auth\] is missing"):
        check_startup()


def test_missing_database_table_stops_the_start_up(write_config) -> None:
    write_config(auth_table())

    with pytest.raises(ValueError, match=r"The table \[database\] is missing"):
        check_startup()


def test_missing_cors_table_stops_the_start_up(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table())

    with pytest.raises(ValueError, match=r"The table \[cors\] is missing"):
        check_startup()


def test_an_invalid_origin_stops_the_start_up(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table() + cors_table(("http://localhost:5173/",)))

    with pytest.raises(ValidationError, match="allowed_origins"):
        check_startup()


def test_an_empty_list_of_origins_passes(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table() + cors_table(()))

    check_startup()


def test_short_secret_key_stops_the_start_up(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table(secret_key="short"))

    with pytest.raises(ValidationError, match="secret_key"):
        check_startup()


def test_every_settings_function_is_checked(monkeypatch: pytest.MonkeyPatch) -> None:
    names = [n for n in dir(config) if n.startswith("get_") and n.endswith("_settings")]
    assert names, "config.py has no settings function, so the test finds nothing to check"

    mocks: dict[str, Mock] = {}
    for name in names:
        assert hasattr(startup, name), f"check_startup does not use {name}"
        mocks[name] = Mock()
        monkeypatch.setattr(startup, name, mocks[name])

    check_startup()

    for name, mock in mocks.items():
        assert mock.call_count == 1, f"check_startup must call {name} once"
