"""Define what the administration shows and accepts."""

from __future__ import annotations

from datetime import date, datetime
from enum import StrEnum
from typing import Annotated
from uuid import UUID

from pydantic import AfterValidator, BaseModel, ConfigDict, EmailStr, StringConstraints

from engram.features.users.schemas import Name, NewPassword


class UserSort(StrEnum):
    """The orders in which the list of the accounts can be read."""

    NEWEST = "newest"
    OLDEST = "oldest"
    NAME_ASC = "name_asc"
    NAME_DESC = "name_desc"


class AdminUserCreate(BaseModel):
    """An account that an admin creates.

    It has no accepted version of the terms, because the admin cannot accept them for the person
    who will use the account. It has no admin flag either: the role changes only on the server.

    Attributes
    ----------
    email : EmailStr
        A valid email address.
    password : str
        The password in plain text, with the same limits as at registration.
    first_name : str | None
        The first name, or ``None``.
    last_name : str | None
        The last name, or ``None``.
    """

    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: NewPassword
    first_name: Name | None = None
    last_name: Name | None = None


def _refuse_null_character(value: str) -> str:
    """Refuse the one character that PostgreSQL cannot store in a text."""
    if "\x00" in value:
        message = "The reason must not contain the null character"
        raise ValueError(message)
    return value


class BlockRequest(BaseModel):
    """The body of a request that blocks an account.

    Attributes
    ----------
    reason : str
        Why the account is blocked, from 1 to 500 characters after the whitespace around it is
        removed. The owner of the account reads it at login.
    """

    model_config = ConfigDict(extra="forbid")

    reason: Annotated[
        str,
        StringConstraints(strip_whitespace=True, min_length=1, max_length=500),
        AfterValidator(_refuse_null_character),
    ]


class AdminUserRead(BaseModel):
    """An account as an admin sees it.

    Only these fields leave the server. A new column of the model ``User`` is not shown unless it
    is added here.

    Attributes
    ----------
    id : UUID
        The id of the account.
    email : str
        The address used to log in.
    first_name : str | None
        The first name, or ``None`` if the user gave none.
    last_name : str | None
        The last name, or ``None`` if the user gave none.
    created_at : datetime
        The moment of registration.
    is_admin : bool
        Whether the account has the admin role.
    blocked_at : datetime | None
        The moment of the block, or ``None`` for an account that is not blocked.
    block_reason : str | None
        Why the account is blocked, or ``None``.
    """

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    first_name: str | None
    last_name: str | None
    created_at: datetime
    is_admin: bool
    blocked_at: datetime | None
    block_reason: str | None


class AccountStats(BaseModel):
    """The numbers of the accounts.

    Attributes
    ----------
    total : int
        All accounts, the admins included.
    blocked : int
        The accounts that are blocked now.
    new_7_days : int
        The accounts that were created in the last 7 days.
    new_30_days : int
        The accounts that were created in the last 30 days.
    """

    model_config = ConfigDict(from_attributes=True)

    total: int
    blocked: int
    new_7_days: int
    new_30_days: int


class ReviewStats(BaseModel):
    """The numbers of the reviews.

    Attributes
    ----------
    total : int
        All reviews that are stored.
    last_7_days : int
        The reviews of the last 7 days.
    """

    model_config = ConfigDict(from_attributes=True)

    total: int
    last_7_days: int


class DayCount(BaseModel):
    """The number of reviews of one day.

    Attributes
    ----------
    date : date
        The day in UTC.
    count : int
        The reviews of that day.
    """

    date: date
    count: int


class AdminStats(BaseModel):
    """The totals of the server, without data about a single account.

    Attributes
    ----------
    accounts : AccountStats
        The numbers of the accounts.
    decks : int
        All decks.
    cards : int
        All cards.
    reviews : ReviewStats
        The numbers of the reviews.
    active_accounts_7_days : int
        The accounts with at least one review in the last 7 days.
    reviews_per_day : list[DayCount]
        The reviews of each of the last 30 days, the oldest first, today included.
    """

    accounts: AccountStats
    decks: int
    cards: int
    reviews: ReviewStats
    active_accounts_7_days: int
    reviews_per_day: list[DayCount]
