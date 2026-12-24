"""Create accounts and change the admin role from the command line of the server.

Run it in the folder ``backend/``::

    python -m engram.features.admin.cli create you@example.com
    python -m engram.features.admin.cli grant you@example.com
    python -m engram.features.admin.cli revoke you@example.com

``create`` asks for the password and does not show it. The password is not an argument, because the
shell keeps its arguments in the history. ``create`` works while the registration is closed, so it
can make the first account of a new server.

The command reads the same configuration file as the application.
"""

from __future__ import annotations

import argparse
import asyncio
import getpass
import sys

from pydantic import ValidationError

from engram.core.config import get_database_settings
from engram.core.database import create_engine, create_sessionmaker
from engram.features.admin.schemas import AdminUserCreate
from engram.features.admin.service import set_admin
from engram.features.users.service import EmailAlreadyRegisteredError, add_user


async def _change_role(email: str, *, is_admin: bool) -> bool:
    """Open a connection to the database, set the role and close the connection."""
    engine = create_engine(get_database_settings())
    try:
        async with create_sessionmaker(engine)() as session:
            return await set_admin(session, email, is_admin=is_admin)
    finally:
        await engine.dispose()


async def _store_account(data: AdminUserCreate) -> None:
    """Open a connection to the database, store the account and close the connection."""
    engine = create_engine(get_database_settings())
    try:
        async with create_sessionmaker(engine)() as session:
            await add_user(session, data.email, data.password, terms_version=None)
    finally:
        await engine.dispose()


def _create(email: str) -> int:
    """Ask for the password twice, create the account and report the result."""
    password = getpass.getpass("Password: ")
    if getpass.getpass("Password again: ") != password:
        print("The passwords are not the same", file=sys.stderr)
        return 1
    try:
        data = AdminUserCreate(email=email, password=password)
    except ValidationError as error:
        # Only the field and the message: the whole error would print the password.
        for problem in error.errors():
            print(f"{problem['loc'][0]}: {problem['msg']}", file=sys.stderr)
        return 1
    try:
        asyncio.run(_store_account(data))
    except EmailAlreadyRegisteredError:
        print(f"The email {email} is already registered", file=sys.stderr)
        return 1
    print(f"The account {email} was created")
    return 0


def main(argv: list[str] | None = None) -> int:
    """Read the arguments, run the action and report the result.

    Parameters
    ----------
    argv : list[str] | None
        The arguments without the name of the program. ``None`` reads them from the command line.

    Returns
    -------
    int
        The exit code: 0 on success, 1 if the action could not be done.
    """
    parser = argparse.ArgumentParser(description="Create accounts and change the admin role.")
    parser.add_argument("action", choices=["create", "grant", "revoke"])
    parser.add_argument("email", help="the email of the account")
    arguments = parser.parse_args(argv)

    if arguments.action == "create":
        return _create(arguments.email)
    is_admin = arguments.action == "grant"
    if not asyncio.run(_change_role(arguments.email, is_admin=is_admin)):
        print(f"No account has the email {arguments.email}", file=sys.stderr)
        return 1
    state = "is now" if is_admin else "is no longer"
    print(f"{arguments.email} {state} an admin")
    return 0


if __name__ == "__main__":
    sys.exit(main())
