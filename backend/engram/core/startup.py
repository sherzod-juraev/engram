"""Check at start-up that the application is configured correctly.

The check loads every settings table of the configuration file, so a mistake stops the
application before it accepts a request, not at the first use of a setting. The check does not
connect to any other service.
"""

from __future__ import annotations

from engram.core.config import get_auth_settings, get_cors_settings, get_database_settings


def check_startup() -> None:
    """Load and validate every table of the configuration file.

    A new settings function of ``engram.core.config`` must be called here. A test fails if one is
    missing.

    Raises
    ------
    FileNotFoundError
        If the configuration file does not exist.
    ValueError
        If a table of the file is missing.
    pydantic.ValidationError
        If a key of a table is missing, unknown or invalid.
    """
    get_database_settings()
    get_auth_settings()
    get_cors_settings()
