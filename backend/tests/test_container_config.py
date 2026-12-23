"""Test the configuration that a container of the backend writes for itself."""

from __future__ import annotations

import runpy
import tomllib
from pathlib import Path

from engram.core.config import AuthSettings, CorsSettings, DatabaseSettings
from tests.helpers import SECRET_KEY

_ENTRYPOINT = Path(__file__).parents[1] / "docker" / "entrypoint.py"


def test_the_written_configuration_is_accepted_by_the_settings_models():
    build_config = runpy.run_path(str(_ENTRYPOINT))["build_config"]

    config = tomllib.loads(build_config("db", 'pass"word', SECRET_KEY))

    database = DatabaseSettings.model_validate(config["database"])
    assert database.host == "db"
    assert database.password.get_secret_value() == 'pass"word'
    assert AuthSettings.model_validate(config["auth"]).secret_key.get_secret_value() == SECRET_KEY
    assert CorsSettings.model_validate(config["cors"]).allowed_origins == ("http://localhost:5173",)
