"""Grant or revoke the admin role from the command line of the server.

Run it in the folder ``backend/``::

    python -m engram.features.admin.cli grant you@example.com
    python -m engram.features.admin.cli revoke you@example.com

The command reads the same configuration file as the application.
"""

from __future__ import annotations

import argparse
import asyncio
import sys

from engram.core.config import get_database_settings
from engram.core.database import create_engine, create_sessionmaker
from engram.features.admin.service import set_admin


async def _change_role(email: str, *, is_admin: bool) -> bool:
    """Open a connection to the database, set the role and close the connection."""
    engine = create_engine(get_database_settings())
    try:
        async with create_sessionmaker(engine)() as session:
            return await set_admin(session, email, is_admin=is_admin)
    finally:
        await engine.dispose()


def main(argv: list[str] | None = None) -> int:
    """Read the arguments, change the role and report the result.

    Parameters
    ----------
    argv : list[str] | None
        The arguments without the name of the program. ``None`` reads them from the command line.

    Returns
    -------
    int
        The exit code: 0 on success, 1 if no account has the email.
    """
    parser = argparse.ArgumentParser(description="Grant or revoke the admin role.")
    parser.add_argument("action", choices=["grant", "revoke"])
    parser.add_argument("email", help="the email of an existing account")
    arguments = parser.parse_args(argv)

    is_admin = arguments.action == "grant"
    if not asyncio.run(_change_role(arguments.email, is_admin=is_admin)):
        print(f"No account has the email {arguments.email}", file=sys.stderr)
        return 1
    state = "is now" if is_admin else "is no longer"
    print(f"{arguments.email} {state} an admin")
    return 0


if __name__ == "__main__":
    sys.exit(main())
