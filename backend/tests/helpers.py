"""Build the text of configuration files for the tests."""

from __future__ import annotations

import json
from uuid import uuid4

# A key of 40 characters, which is more than the minimum of 32.
SECRET_KEY = "test-secret-key-0123456789-abcdefghijk"

DATABASE_TABLE = """
[database]
host = "localhost"
port = 5432
name = "engram"
user = "engram"
password = "secret-password"
"""


def auth_table(
    *,
    secret_key: str = SECRET_KEY,
    algorithm: str = "HS256",
    minutes: int = 60,
    registration_open: str | None = "true",
) -> str:
    """Build the table ``[auth]``, with valid values unless a test changes one."""
    # The value is written as TOML text. `None` leaves the key out.
    flag = "" if registration_open is None else f"registration_open = {registration_open}\n"
    return f"""
[auth]
secret_key = "{secret_key}"
algorithm = "{algorithm}"
access_token_expire_minutes = {minutes}
{flag}"""


def cors_table(origins: tuple[str, ...] = ("http://localhost:5173",)) -> str:
    """Build the table ``[cors]``, with one valid origin unless a test gives other origins."""
    return f"""
[cors]
allowed_origins = {json.dumps(list(origins))}
"""


# A password that is valid for registration: from 8 to 128 characters.
PASSWORD = "correct horse battery"


def new_email() -> str:
    """Build an email that no other test and no real user has.

    The tests roll back their changes, but a unique address also keeps them independent of each
    other and of the rows that a person has created by hand in the same database.
    """
    return f"test-{uuid4().hex}@example.com"
