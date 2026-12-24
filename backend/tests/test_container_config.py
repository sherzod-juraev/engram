"""Test the configuration that a container of the backend writes for itself."""

from __future__ import annotations

import runpy
import tomllib
from pathlib import Path

import pytest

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


@pytest.mark.parametrize("value", [True, False])
def test_the_written_configuration_holds_the_registration_flag(value: bool):
    build_config = runpy.run_path(str(_ENTRYPOINT))["build_config"]

    config = tomllib.loads(build_config("db", "password", SECRET_KEY, registration_open=value))

    assert AuthSettings.model_validate(config["auth"]).registration_open is value


def test_only_true_and_false_are_read_from_the_environment():
    read_flag = runpy.run_path(str(_ENTRYPOINT))["read_flag"]

    assert read_flag("NAME", "true") is True
    assert read_flag("NAME", "false") is False
    for value in ("", "False", "0", "no"):
        with pytest.raises(ValueError, match="NAME"):
            read_flag("NAME", value)
