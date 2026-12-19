from __future__ import annotations

from typing import TYPE_CHECKING

import pytest

from engram.core.config import _read_config, get_database_settings

if TYPE_CHECKING:
    from collections.abc import Iterator
    from pathlib import Path

VALID_CONFIG = """
[database]
host = "localhost"
port = 5432
name = "engram"
user = "engram"
password = "secret-password"
"""


@pytest.fixture(autouse=True)
def clear_config_cache() -> Iterator[None]:
    """Forget the cached configuration before and after each test."""
    _read_config.cache_clear()
    get_database_settings.cache_clear()
    yield
    _read_config.cache_clear()
    get_database_settings.cache_clear()


@pytest.fixture
def write_config(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Return a function that writes a configuration file and points ENGRAM_CONFIG to it."""

    def write(text: str = VALID_CONFIG) -> Path:
        path = tmp_path / "config.toml"
        path.write_text(text, encoding="utf-8")
        monkeypatch.setenv("ENGRAM_CONFIG", str(path))
        return path

    return write
