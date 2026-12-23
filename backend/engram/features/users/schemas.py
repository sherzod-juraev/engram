"""Define the request and response bodies of the users feature.

The schemas are separate from the model ``User``. A response schema lists the fields that may
leave the server, so ``password_hash`` cannot be sent by mistake.
"""

from __future__ import annotations

from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, EmailStr, Field


class UserCreate(BaseModel):
    """The body of a registration request.

    Attributes
    ----------
    email : EmailStr
        A valid email address. The service converts it to lowercase before it is stored.
    password : str
        The password in plain text, from 8 to 128 characters. The upper limit keeps the size of
        a request small. It is not a rule for good passwords.
    terms_version : str
        The version of the legal documents that the user was shown and accepted, as
        ``GET /legal`` gave it.
    """

    model_config = ConfigDict(extra="forbid")

    email: EmailStr
    password: str = Field(min_length=8, max_length=128)
    terms_version: str = Field(max_length=10)


class UserRead(BaseModel):
    """The public view of a user.

    The model ``User`` has no secret field except ``password_hash``, which is not listed here.

    Attributes
    ----------
    id : UUID
        The id of the user.
    email : str
        The email of the user, in lowercase.
    """

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    email: str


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
