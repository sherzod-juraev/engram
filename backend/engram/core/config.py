"""Read the configuration of engram from a TOML file.

Every table of the file has one frozen Pydantic model. The file is read and validated when a
settings function is called for the first time, and the result is cached. The application calls
these functions when it starts, so a mistake in the file stops the application at once.
"""

from __future__ import annotations

import os
import tomllib
from functools import cache
from pathlib import Path
from typing import TYPE_CHECKING

from pydantic import BaseModel, ConfigDict, SecretStr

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
