"""Define the request and response bodies of the users feature.

The schemas are separate from the model ``User``. A response schema lists the fields that may
leave the server, so ``password_hash`` cannot be sent by mistake.
"""

from __future__ import annotations

from typing import Annotated, Literal
from uuid import UUID

from pydantic import (
    AfterValidator,
    BaseModel,
    ConfigDict,
    EmailStr,
    Field,
    StringConstraints,
)


def _clean_name(value: str) -> str | None:
    """Turn an empty name into ``None`` and refuse the character that PostgreSQL cannot store."""
    if "\x00" in value:
        message = "The name must not contain the null character"
        raise ValueError(message)
    return value or None


# The whitespace around a name is removed before the length is checked. There is no rule for the
# letters of a name: apostrophes, spaces, hyphens and every alphabet are normal.
Name = Annotated[
    str,
    StringConstraints(strip_whitespace=True, max_length=100),
    AfterValidator(_clean_name),
]

# The rule for a password that is being set. The upper limit keeps the size of a request small. It
# is not a rule for good passwords.
NewPassword = Annotated[str, Field(min_length=8, max_length=128)]


class UserCreate(BaseModel):
    """The body of a registration request.

    Attributes
    ----------
    email : EmailStr
        A valid email address. The service converts it to lowercase before it is stored.
    password : str
        The password in plain text, from 8 to 128 characters.
    terms_version : str
        The version of the legal documents that the user was shown and accepted, as
        ``GET /legal`` gave it.
    """

    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: NewPassword
    terms_version: str = Field(max_length=10)


class UserUpdate(BaseModel):
    """The body of a request that changes the names of the current user.

    Only the fields that the client sends change. ``null`` or an empty text removes a name. The
    email and the password are not part of this request, because changing them needs the
    current password.

    Attributes
    ----------
    first_name : str | None
        The first name, at most 100 characters after the whitespace around it is removed.
    last_name : str | None
        The last name, with the same limit.
    """

    model_config = ConfigDict(extra="forbid")

    first_name: Name | None = None
    last_name: Name | None = None


class EmailChange(BaseModel):
    """The body of a request that changes the email of the current user.

    Attributes
    ----------
    new_email : EmailStr
        A valid email address. The service converts it to lowercase before it is stored.
    current_password : str
        The password of the account, so that an open browser is not enough to take it over.
    """

    model_config = ConfigDict(extra="forbid")

    new_email: EmailStr
    current_password: str = Field(max_length=128)


class PasswordChange(BaseModel):
    """The body of a request that changes the password of the current user.

    The client asks the user to type the new password twice and sends it once.

    Attributes
    ----------
    current_password : str
        The password of the account.
    new_password : str
        The new password, with the same limits as at registration.
    """

    model_config = ConfigDict(extra="forbid")

    current_password: str = Field(max_length=128)
    new_password: NewPassword


class RegistrationRead(BaseModel):
    """Whether a visitor may create an account.

    Attributes
    ----------
    open : bool
        ``False`` when the configuration closes the registration.
    """

    open: bool


class UserRead(BaseModel):
    """The public view of a user.

    The model ``User`` has no secret field except ``password_hash``, which is not listed here.

    Attributes
    ----------
    id : UUID
        The id of the user.
    email : str
        The email of the user, in lowercase.
    first_name : str | None
        The first name, or ``None``.
    last_name : str | None
        The last name, or ``None``.
    is_admin : bool
        Whether the account has the admin role.
    """

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str
    first_name: str | None
    last_name: str | None
    is_admin: bool


class TokenRead(BaseModel):
    """The response of a successful login.

    Attributes
    ----------
    access_token : str
        The signed JWT. The client sends it in the ``Authorization: Bearer`` header.
    token_type : str
        Always ``"bearer"``, as the OAuth2 standard names it.
    """

    access_token: str
    token_type: Literal["bearer"] = "bearer"
