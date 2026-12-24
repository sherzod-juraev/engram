"""Read the configuration of engram from a TOML file.

Every table of the file has one frozen Pydantic model. The file is read and validated when a
settings function is called for the first time, and the result is cached. The application calls
``check_startup`` of ``engram.core.startup`` when it starts, which calls every settings function,
so a mistake in the file stops the application at once.
"""

from __future__ import annotations

import os
import tomllib
from functools import cache
from pathlib import Path
from typing import TYPE_CHECKING, Literal
from urllib.parse import urlsplit

from pydantic import BaseModel, ConfigDict, Field, SecretStr, field_validator

if TYPE_CHECKING:
    from typing import Any

# The environment variable that holds the path of the configuration file.
CONFIG_ENV_VAR = "ENGRAM_CONFIG"
# Without the variable, the file `config.toml` in the `backend/` folder is read.
DEFAULT_CONFIG_PATH = Path(__file__).parents[2] / "config.toml"


class DatabaseSettings(BaseModel):
    """The settings of the PostgreSQL connection, from the table ``[database]``.

    The model is frozen, so the cached object cannot be changed by mistake. A key that the model
    does not know is an error, which catches a misspelled key. A wrong value is reported without
    the value itself, so a secret cannot leak into an error message.

    Attributes
    ----------
    host : str
        The host name or the address of the database server.
    port : int
        The port of the database server.
    name : str
        The name of the database.
    user : str
        The name of the database user.
    password : SecretStr
        The password of the database user. Its ``repr`` shows only asterisks.
    """

    model_config = ConfigDict(frozen=True, extra="forbid", hide_input_in_errors=True)

    host: str
    port: int
    name: str
    user: str
    password: SecretStr


class AuthSettings(BaseModel):
    """The settings of the authentication, from the table ``[auth]``.

    The model follows the same rules as ``DatabaseSettings``: it is frozen, an unknown key is an
    error, and a wrong value is reported without the value itself.

    Attributes
    ----------
    secret_key : SecretStr
        The key that signs the access tokens. It must have at least 32 characters, because HS256
        needs a key of at least 256 bits (RFC 7518, section 3.2). Anyone who knows the key can
        create a valid token. Its ``repr`` shows only asterisks.
    algorithm : Literal["HS256"]
        The signing algorithm of the tokens. The type allows only one value, so a mistake in the
        file cannot turn on a weak algorithm such as ``none``.
    access_token_expire_minutes : int
        How many minutes an access token stays valid. It must be greater than zero.
    registration_open : bool
        Whether a visitor may create an account. It has no default, so a deployment that forgot it
        does not start, instead of accepting accounts from anyone.
    """

    model_config = ConfigDict(frozen=True, extra="forbid", hide_input_in_errors=True)

    # HS256 needs a key of at least 256 bits (RFC 7518, section 3.2). A shorter key is refused.
    secret_key: SecretStr = Field(min_length=32)
    # Only one algorithm is allowed, so a typo in the file cannot turn on a weak one such as `none`.
    algorithm: Literal["HS256"]
    access_token_expire_minutes: int = Field(gt=0)
    # Strict, so that only `true` and `false` of TOML are accepted, not a text such as "no".
    registration_open: bool = Field(strict=True)


class CorsSettings(BaseModel):
    """The settings of CORS, from the table ``[cors]``.

    A browser lets a page read the answer of the API only when the API names the origin of the
    page. The model follows the same rules as ``DatabaseSettings``: it is frozen, and an unknown
    key is an error. The table and its key are required, so the operator decides on purpose. An
    empty list is a valid decision: no other origin may read the answers, which is right when the
    frontend and the API share one origin.

    Attributes
    ----------
    allowed_origins : tuple[str, ...]
        The origins of the pages that may call the API, for example ``http://localhost:5173``. An
        origin is a scheme (``http`` or ``https``), a host and an optional port, in lowercase,
        with no path and no trailing slash, because the browser sends the origin in that form and
        compares it as a text. ``*`` is refused, so no page of any site can be allowed by a mistake.
    """

    model_config = ConfigDict(frozen=True, extra="forbid", hide_input_in_errors=True)

    allowed_origins: tuple[str, ...]

    @field_validator("allowed_origins")
    @classmethod
    def validate_allowed_origins(cls, origins: tuple[str, ...]) -> tuple[str, ...]:
        """Refuse an origin that the browser could never send.

        Parameters
        ----------
        origins : tuple[str, ...]
            The origins from the file.

        Returns
        -------
        tuple[str, ...]
            The same origins, when each of them has the form of an origin.

        Raises
        ------
        ValueError
            If an origin is not ``http://host`` or ``https://host`` with an optional port, in
            lowercase, with no path, query, fragment or user name.
        """
        for origin in origins:
            parts = urlsplit(origin)
            # Building the origin again from its parts drops a path, a query and a fragment, so
            # the result equals the text only when the text was an origin.
            rebuilt = f"{parts.scheme}://{parts.netloc}"
            if (
                parts.scheme not in {"http", "https"}
                or not parts.hostname
                or parts.username is not None
                or origin != rebuilt
                or origin != origin.lower()
            ):
                raise ValueError(
                    f"The origin {origin!r} must have the form http://host or https://host, "
                    "with an optional port, in lowercase, with no path and no trailing slash"
                )
            # Reading the port raises ValueError for a text that is not a port or is out of range.
            _ = parts.port
        return origins


def _config_path() -> Path:
    """Find the path of the configuration file.

    Returns
    -------
    Path
        The value of the environment variable ``ENGRAM_CONFIG`` if it is set, otherwise
        ``DEFAULT_CONFIG_PATH``.
    """
    return Path(os.environ.get(CONFIG_ENV_VAR, DEFAULT_CONFIG_PATH))


@cache
def _read_config() -> dict[str, Any]:
    """Read the whole configuration file once.

    Returns
    -------
    dict[str, Any]
        The tables of the file, as the TOML parser returns them.

    Raises
    ------
    FileNotFoundError
        If the file does not exist.
    tomllib.TOMLDecodeError
        If the file is not valid TOML.
    """
    return tomllib.loads(_config_path().read_text(encoding="utf-8"))


def _read_table(name: str) -> dict[str, Any]:
    """Take one table from the configuration file.

    Parameters
    ----------
    name : str
        The name of the table, for example ``"database"``.

    Returns
    -------
    dict[str, Any]
        The keys and the values of the table.

    Raises
    ------
    ValueError
        If the file has no table with this name.
    """
    config = _read_config()
    if name not in config:
        raise ValueError(f"The table [{name}] is missing in {_config_path()}")
    table: dict[str, Any] = config[name]
    return table


@cache
def get_database_settings() -> DatabaseSettings:
    """Get the validated settings of the database connection.

    The result is cached, so the file is read and validated only once. Tests that change the
    file must call ``get_database_settings.cache_clear()``.

    Returns
    -------
    DatabaseSettings
        The frozen settings from the table ``[database]``.

    Raises
    ------
    FileNotFoundError
        If the configuration file does not exist.
    ValueError
        If the table ``[database]`` is missing.
    pydantic.ValidationError
        If a key is missing, unknown or has a wrong type.
    """
    return DatabaseSettings.model_validate(_read_table("database"))


@cache
def get_auth_settings() -> AuthSettings:
    """Get the validated settings of the authentication.

    The result is cached, so the file is read and validated only once. Tests that change the
    file must call ``get_auth_settings.cache_clear()``.

    Returns
    -------
    AuthSettings
        The frozen settings from the table ``[auth]``.

    Raises
    ------
    FileNotFoundError
        If the configuration file does not exist.
    ValueError
        If the table ``[auth]`` is missing.
    pydantic.ValidationError
        If a key is missing, unknown or invalid, for example a ``secret_key`` that is too short.
    """
    return AuthSettings.model_validate(_read_table("auth"))


@cache
def get_cors_settings() -> CorsSettings:
    """Get the validated settings of CORS.

    The result is cached, so the file is read and validated only once. Tests that change the
    file must call ``get_cors_settings.cache_clear()``.

    Returns
    -------
    CorsSettings
        The frozen settings from the table ``[cors]``.

    Raises
    ------
    FileNotFoundError
        If the configuration file does not exist.
    ValueError
        If the table ``[cors]`` is missing.
    pydantic.ValidationError
        If the key is missing, unknown or invalid, for example an origin with a trailing slash.
    """
    return CorsSettings.model_validate(_read_table("cors"))
