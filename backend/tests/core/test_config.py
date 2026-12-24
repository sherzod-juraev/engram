from __future__ import annotations

import tomllib
from pathlib import Path

import pytest
from pydantic import ValidationError

from engram.core.config import (
    DEFAULT_CONFIG_PATH,
    AuthSettings,
    CorsSettings,
    DatabaseSettings,
    _config_path,
    get_auth_settings,
    get_cors_settings,
    get_database_settings,
)
from tests.helpers import DATABASE_TABLE, SECRET_KEY, auth_table, cors_table


def test_valid_file_gives_database_settings(write_config) -> None:
    write_config()

    settings = get_database_settings()

    assert settings.host == "localhost"
    assert settings.port == 5432
    assert settings.name == "engram"
    assert settings.user == "engram"
    assert settings.password.get_secret_value() == "secret-password"


def test_password_is_hidden_in_repr(write_config) -> None:
    write_config()

    settings = get_database_settings()

    assert "secret-password" not in repr(settings)
    assert "secret-password" not in str(settings)


def test_settings_are_frozen(write_config) -> None:
    write_config()
    settings = get_database_settings()

    with pytest.raises(ValidationError):
        settings.host = "other"


def test_settings_are_cached(write_config) -> None:
    write_config()

    assert get_database_settings() is get_database_settings()


def test_missing_key_is_an_error(write_config) -> None:
    write_config(
        """
[database]
host = "localhost"
port = 5432
name = "engram"
password = "secret-password"
"""
    )

    with pytest.raises(ValidationError, match="user"):
        get_database_settings()


def test_wrong_type_is_an_error_without_the_value(write_config) -> None:
    write_config(
        """
[database]
host = "localhost"
port = "not a number"
name = "engram"
user = "engram"
password = 12345
"""
    )

    with pytest.raises(ValidationError) as error:
        get_database_settings()

    assert "port" in str(error.value)
    assert "not a number" not in str(error.value)
    assert "12345" not in str(error.value)


def test_unknown_key_is_an_error(write_config) -> None:
    write_config(
        """
[database]
host = "localhost"
port = 5432
name = "engram"
user = "engram"
password = "secret-password"
pasword = "typo"
"""
    )

    with pytest.raises(ValidationError, match="pasword"):
        get_database_settings()


def test_missing_table_is_an_error(write_config) -> None:
    write_config('[databse]\nhost = "localhost"\n')

    with pytest.raises(ValueError, match=r"The table \[database\] is missing"):
        get_database_settings()


def test_missing_file_is_an_error(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("ENGRAM_CONFIG", str(tmp_path / "missing.toml"))

    with pytest.raises(FileNotFoundError):
        get_database_settings()


def test_invalid_toml_is_an_error(write_config) -> None:
    write_config("[database\nhost = ")

    with pytest.raises(tomllib.TOMLDecodeError):
        get_database_settings()


def test_environment_variable_selects_the_file(write_config) -> None:
    path = write_config()

    assert _config_path() == path


def test_default_path_is_used_without_the_variable(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.delenv("ENGRAM_CONFIG", raising=False)

    assert _config_path() == DEFAULT_CONFIG_PATH
    assert DEFAULT_CONFIG_PATH.name == "config.toml"
    assert DEFAULT_CONFIG_PATH.parent == Path(__file__).parents[2]


def test_example_file_is_valid(monkeypatch: pytest.MonkeyPatch) -> None:
    example = DEFAULT_CONFIG_PATH.with_name("config.example.toml")
    monkeypatch.setenv("ENGRAM_CONFIG", str(example))

    assert isinstance(get_database_settings(), DatabaseSettings)


def test_valid_file_gives_auth_settings(write_config) -> None:
    write_config()

    settings = get_auth_settings()

    assert settings.secret_key.get_secret_value() == SECRET_KEY
    assert settings.algorithm == "HS256"
    assert settings.access_token_expire_minutes == 60


def test_secret_key_is_hidden_in_repr(write_config) -> None:
    write_config()

    settings = get_auth_settings()

    assert SECRET_KEY not in repr(settings)
    assert SECRET_KEY not in str(settings)


def test_short_secret_key_is_refused_without_showing_it(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table(secret_key="short-unique-marker"))

    with pytest.raises(ValidationError, match="secret_key") as error:
        get_auth_settings()

    assert "short-unique-marker" not in str(error.value)


@pytest.mark.parametrize("algorithm", ["none", "HS512", "RS256"])
def test_only_one_algorithm_is_allowed(write_config, algorithm: str) -> None:
    write_config(DATABASE_TABLE + auth_table(algorithm=algorithm))

    with pytest.raises(ValidationError, match="algorithm"):
        get_auth_settings()


@pytest.mark.parametrize("minutes", [0, -5])
def test_token_lifetime_must_be_positive(write_config, minutes: int) -> None:
    write_config(DATABASE_TABLE + auth_table(minutes=minutes))

    with pytest.raises(ValidationError, match="access_token_expire_minutes"):
        get_auth_settings()


def test_unknown_auth_key_is_an_error(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table() + "refresh_token_days = 7\n")

    with pytest.raises(ValidationError, match="refresh_token_days"):
        get_auth_settings()


def test_missing_auth_table_is_an_error(write_config) -> None:
    write_config(DATABASE_TABLE)

    with pytest.raises(ValueError, match=r"The table \[auth\] is missing"):
        get_auth_settings()


def test_example_file_secret_key_must_be_replaced(monkeypatch: pytest.MonkeyPatch) -> None:
    example = DEFAULT_CONFIG_PATH.with_name("config.example.toml")
    monkeypatch.setenv("ENGRAM_CONFIG", str(example))

    with pytest.raises(ValidationError, match="secret_key"):
        get_auth_settings()


def test_example_file_has_the_other_auth_values_right(monkeypatch: pytest.MonkeyPatch) -> None:
    example = DEFAULT_CONFIG_PATH.with_name("config.example.toml")
    table = tomllib.loads(example.read_text(encoding="utf-8"))["auth"]

    # With a real key in place of the placeholder, the example is a valid table.
    table["secret_key"] = SECRET_KEY

    assert isinstance(AuthSettings.model_validate(table), AuthSettings)


def test_valid_file_gives_cors_settings(write_config) -> None:
    write_config(
        DATABASE_TABLE
        + auth_table()
        + cors_table(("http://localhost:5173", "https://app.engram.com"))
    )

    settings = get_cors_settings()

    assert settings.allowed_origins == ("http://localhost:5173", "https://app.engram.com")


def test_an_empty_list_of_origins_is_a_valid_decision(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table() + cors_table(()))

    assert get_cors_settings().allowed_origins == ()


@pytest.mark.parametrize(
    "origin",
    [
        "http://localhost",
        "http://localhost:5173",
        "https://app.engram.com",
        "http://127.0.0.1:3000",
        "http://[::1]:5173",
    ],
)
def test_an_origin_in_the_form_of_a_browser_is_accepted(write_config, origin: str) -> None:
    write_config(DATABASE_TABLE + auth_table() + cors_table((origin,)))

    assert get_cors_settings().allowed_origins == (origin,)


@pytest.mark.parametrize(
    "origin",
    [
        "*",
        "",
        "localhost:5173",
        "http://",
        "ftp://localhost",
        "http://localhost:5173/",
        "http://localhost:5173/app",
        "http://localhost:5173?x=1",
        "http://localhost:5173#top",
        "http://user@localhost:5173",
        "HTTP://localhost:5173",
        "http://LOCALHOST:5173",
        "http://localhost:99999",
        "http://localhost:port",
    ],
)
def test_an_origin_that_a_browser_never_sends_is_refused(write_config, origin: str) -> None:
    write_config(DATABASE_TABLE + auth_table() + cors_table((origin,)))

    with pytest.raises(ValidationError, match="allowed_origins"):
        get_cors_settings()


def test_one_bad_origin_in_the_list_is_enough_to_refuse_it(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table() + cors_table(("http://localhost:5173", "*")))

    with pytest.raises(ValidationError, match="allowed_origins"):
        get_cors_settings()


def test_the_origins_must_be_a_list_and_not_one_text(write_config) -> None:
    write_config(
        DATABASE_TABLE + auth_table() + '[cors]\nallowed_origins = "http://localhost:5173"\n'
    )

    with pytest.raises(ValidationError, match="allowed_origins"):
        get_cors_settings()


def test_the_cors_settings_cannot_be_changed(write_config) -> None:
    write_config()

    with pytest.raises(ValidationError, match="frozen"):
        get_cors_settings().allowed_origins = ()


def test_unknown_cors_key_is_an_error(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table() + cors_table() + "allow_credentials = true\n")

    with pytest.raises(ValidationError, match="allow_credentials"):
        get_cors_settings()


def test_missing_cors_key_is_an_error(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table() + "[cors]\n")

    with pytest.raises(ValidationError, match="allowed_origins"):
        get_cors_settings()


def test_missing_cors_table_is_an_error(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table())

    with pytest.raises(ValueError, match=r"The table \[cors\] is missing"):
        get_cors_settings()


def test_example_file_has_a_valid_cors_table() -> None:
    example = DEFAULT_CONFIG_PATH.with_name("config.example.toml")
    table = tomllib.loads(example.read_text(encoding="utf-8"))["cors"]

    settings = CorsSettings.model_validate(table)

    assert settings.allowed_origins == ("http://localhost:5173",)


@pytest.mark.parametrize("value", [None, '"false"', "0"], ids=["missing", "text", "number"])
def test_registration_open_must_be_a_toml_boolean(write_config, value: str | None) -> None:
    write_config(DATABASE_TABLE + auth_table(registration_open=value) + cors_table())

    with pytest.raises(ValidationError, match="registration_open"):
        get_auth_settings()


def test_registration_open_false_is_read(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table(registration_open="false") + cors_table())

    assert get_auth_settings().registration_open is False
