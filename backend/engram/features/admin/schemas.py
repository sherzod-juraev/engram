"""Define what the administration shows and accepts."""

from __future__ import annotations

from datetime import datetime
from enum import StrEnum
from uuid import UUID

from pydantic import BaseModel, ConfigDict


class UserSort(StrEnum):
    """The orders in which the list of the accounts can be read."""

    NEWEST = "newest"
    OLDEST = "oldest"
    NAME_ASC = "name_asc"
    NAME_DESC = "name_desc"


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
    """

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    first_name: str | None
    last_name: str | None
    created_at: datetime
    is_admin: bool
