"""Create and find users.

The functions work with an ``AsyncSession`` and know nothing about HTTP. The router turns their
results and errors into responses. ``get_session`` never commits, so a function that changes data
calls ``session.commit()`` itself.
"""

from __future__ import annotations

from typing import TYPE_CHECKING

from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError

from engram.core.security import hash_password, verify_password
from engram.features.legal.service import current_version
from engram.features.users.models import User

if TYPE_CHECKING:
    from uuid import UUID

    from sqlalchemy.ext.asyncio import AsyncSession


class EmailAlreadyRegisteredError(Exception):
    """A user with the same email already exists."""


class WrongPasswordError(Exception):
    """The current password that the user gave is not the password of the account."""


class OutdatedTermsError(Exception):
    """The accepted version of the legal documents is not the one in force."""


def normalize_email(email: str) -> str:
    """Convert an email to the form in which it is stored and compared.

    Registration and login both use this function, so one address has one spelling in the
    database. The database constraint ``ck_users_email_lowercase`` refuses any other form.

    Parameters
    ----------
    email : str
        The email as the client sent it.

    Returns
    -------
    str
        The email without surrounding whitespace and in lowercase.
    """
    return email.strip().lower()


async def create_user(session: AsyncSession, email: str, password: str, terms_version: str) -> User:
    """Register a new user and commit.

    The function does not check first whether the email exists. It inserts the row and lets the
    unique constraint decide, so two parallel requests with the same email cannot both succeed.

    Parameters
    ----------
    session : AsyncSession
        The session in which the user is added and committed.
    email : str
        The email of the new user. It is normalized before it is stored.
    password : str
        The password in plain text. Only its Argon2id hash is stored.
    terms_version : str
        The version of the legal documents that the user accepted. It is stored with the time of
        the database.

    Returns
    -------
    User
        The stored user.

    Raises
    ------
    OutdatedTermsError
        If ``terms_version`` is not the current version. No user is stored.
    EmailAlreadyRegisteredError
        If a user with the same email exists. The session is rolled back and can be used again.
    """
    if terms_version != current_version():
        raise OutdatedTermsError
    return await add_user(session, email, password, terms_version=terms_version)


async def add_user(
    session: AsyncSession,
    email: str,
    password: str,
    *,
    terms_version: str | None,
    first_name: str | None = None,
    last_name: str | None = None,
) -> User:
    """Store a new account and commit.

    The registration uses this function after it has checked the accepted terms, and the
    administration uses it for an account whose owner has accepted nothing.

    Parameters
    ----------
    session : AsyncSession
        The session in which the user is added and committed.
    email : str
        The email of the new user. It is normalized before it is stored.
    password : str
        The password in plain text. Only its Argon2id hash is stored.
    terms_version : str | None
        The accepted version of the legal documents, or ``None`` if nobody accepted them. The
        time of the acceptance is stored only with a version.
    first_name : str | None
        The first name, or ``None``.
    last_name : str | None
        The last name, or ``None``.

    Returns
    -------
    User
        The stored user.

    Raises
    ------
    EmailAlreadyRegisteredError
        If a user with the same email exists. The session is rolled back and can be used again.
    """
    user = User(
        email=normalize_email(email),
        password_hash=await hash_password(password),
        terms_version=terms_version,
        terms_accepted_at=None if terms_version is None else func.now(),
        first_name=first_name,
        last_name=last_name,
    )
    session.add(user)
    try:
        await session.commit()
    except IntegrityError as error:
        await session.rollback()
        # The email is already in lowercase, so only the unique constraint can fail here.
        raise EmailAlreadyRegisteredError from error
    return user


async def authenticate(session: AsyncSession, email: str, password: str) -> User | None:
    """Find the user with this email and check the password.

    The result is the same for an unknown email and for a wrong password, so the caller cannot
    tell the two cases apart.

    Parameters
    ----------
    session : AsyncSession
        The session in which the user is read.
    email : str
        The email as the client sent it. It is normalized before the search.
    password : str
        The password in plain text.

    Returns
    -------
    User | None
        The user if the password is correct, otherwise ``None``.
    """
    user = await session.scalar(select(User).where(User.email == normalize_email(email)))
    if user is None or not await verify_password(password, user.password_hash):
        return None
    return user


async def get_user(session: AsyncSession, user_id: UUID) -> User | None:
    """Find a user by id.

    Parameters
    ----------
    session : AsyncSession
        The session in which the user is read.
    user_id : UUID
        The id of the user.

    Returns
    -------
    User | None
        The user, or ``None`` if no user has this id.
    """
    return await session.get(User, user_id)


async def update_names(session: AsyncSession, user: User, changes: dict[str, str | None]) -> User:
    """Change the names of a user and commit.

    Parameters
    ----------
    session : AsyncSession
        The session in which the user is changed and committed.
    user : User
        The user to change.
    changes : dict[str, str | None]
        The new values by field name, ``first_name`` or ``last_name``. A missing field stays as
        it is and ``None`` removes the name. A dictionary keeps these two cases apart, which two
        optional parameters could not.

    Returns
    -------
    User
        The changed user.
    """
    for field, value in changes.items():
        setattr(user, field, value)
    await session.commit()
    return user


async def change_email(
    session: AsyncSession, user: User, new_email: str, current_password: str
) -> User:
    """Change the email of a user and commit.

    Parameters
    ----------
    session : AsyncSession
        The session that holds ``user``.
    user : User
        The user to change.
    new_email : str
        The new address. It is normalized before it is stored.
    current_password : str
        The password of the account in plain text.

    Returns
    -------
    User
        The changed user.

    Raises
    ------
    WrongPasswordError
        If ``current_password`` is wrong. Nothing changes.
    EmailAlreadyRegisteredError
        If another user has the address. The session is rolled back and can be used again.
    """
    if not await verify_password(current_password, user.password_hash):
        raise WrongPasswordError
    user.email = normalize_email(new_email)
    try:
        await session.commit()
    except IntegrityError as error:
        await session.rollback()
        raise EmailAlreadyRegisteredError from error
    return user


async def change_password(
    session: AsyncSession, user: User, current_password: str, new_password: str
) -> User:
    """Change the password of a user, end the old tokens and commit.

    Parameters
    ----------
    session : AsyncSession
        The session that holds ``user``.
    user : User
        The user to change.
    current_password : str
        The password of the account in plain text.
    new_password : str
        The new password in plain text. Only its hash is stored.

    Returns
    -------
    User
        The changed user, with the raised ``token_version``.

    Raises
    ------
    WrongPasswordError
        If ``current_password`` is wrong. Nothing changes.
    """
    if not await verify_password(current_password, user.password_hash):
        raise WrongPasswordError
    user.password_hash = await hash_password(new_password)
    user.token_version += 1
    await session.commit()
    return user
