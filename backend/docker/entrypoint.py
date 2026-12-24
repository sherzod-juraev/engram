"""Start a command in a container of the backend, with a configuration file.

The image holds no configuration. When the file that ``ENGRAM_CONFIG`` names does not exist, the
script writes one for local use from the environment of the container. The key that signs the
tokens is random, so no key is stored in the repository or in the image. A new container has a new
key, and the users of the old one log in again. A file that already exists, for example a mounted
one, is left as it is.
"""

from __future__ import annotations

import json
import os
import secrets
import sys
from pathlib import Path


def read_flag(name: str, value: str) -> bool:
    """Read ``true`` or ``false`` from the text of an environment variable.

    Another text stops the start. A typo must not decide silently whether strangers may register.

    Parameters
    ----------
    name : str
        The name of the variable, for the message of the error.
    value : str
        The text of the variable.

    Returns
    -------
    bool
        ``True`` for ``true`` and ``False`` for ``false``.

    Raises
    ------
    ValueError
        If the text is neither ``true`` nor ``false``.
    """
    if value not in ("true", "false"):
        raise ValueError(f"{name} must be true or false, not {value!r}")
    return value == "true"


def build_config(
    host: str, password: str, secret_key: str, *, registration_open: bool = True
) -> str:
    """Build the text of a configuration file for the containers of Docker Compose.

    Parameters
    ----------
    host : str
        The host name of the database server.
    password : str
        The password of the database user.
    secret_key : str
        The key that signs the access tokens.
    registration_open : bool
        Whether a visitor may create an account.

    Returns
    -------
    str
        The tables ``[database]``, ``[auth]`` and ``[cors]`` in TOML. The origin of the Vite
        server is allowed, so that ``npm run dev`` can use this backend.
    """
    # A JSON string is a valid TOML string, so a quote in a value cannot break the file.
    return f"""[database]
host = {json.dumps(host)}
port = 5432
name = "engram"
user = "engram"
password = {json.dumps(password)}

[auth]
secret_key = {json.dumps(secret_key)}
algorithm = "HS256"
access_token_expire_minutes = 60
registration_open = {json.dumps(registration_open)}

[cors]
allowed_origins = ["http://localhost:5173"]
"""


def main() -> None:
    """Write the configuration file if it is missing, and then run the command of the container.

    The command replaces this process, so it receives the signals of Docker, for example the one
    that stops the container.
    """
    path = Path(os.environ["ENGRAM_CONFIG"])
    if not path.exists():
        text = build_config(
            os.environ["ENGRAM_DATABASE_HOST"],
            os.environ["ENGRAM_DATABASE_PASSWORD"],
            secrets.token_urlsafe(48),
            registration_open=read_flag(
                "ENGRAM_REGISTRATION_OPEN", os.environ.get("ENGRAM_REGISTRATION_OPEN", "true")
            ),
        )
        path.write_text(text, encoding="utf-8")
    os.execvp(sys.argv[1], sys.argv[1:])


if __name__ == "__main__":
    main()
