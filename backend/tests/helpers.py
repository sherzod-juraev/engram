"""Build the text of configuration files for the tests."""

from __future__ import annotations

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


def auth_table(*, secret_key: str = SECRET_KEY, algorithm: str = "HS256", minutes: int = 60) -> str:
    """Build the table ``[auth]``, with valid values unless a test changes one."""
    return f"""
[auth]
secret_key = "{secret_key}"
algorithm = "{algorithm}"
access_token_expire_minutes = {minutes}
"""
