"""Define the request and response bodies of the decks feature.

The schemas are separate from the model ``Deck``, as in the users feature. A response schema
lists the fields that may leave the server. A request schema refuses a field that it does not
declare, so a typo or an ``owner_id`` in the body gives the status 422 and is never ignored in
silence.
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints

# The whitespace around a title is removed before the length is checked, so a title of spaces
# only is refused. The same limits are in the model and in the check constraint of the table.
_Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=100)]


class DeckCreate(BaseModel):
    """The body of a request that creates a deck.

    Attributes
    ----------
    title : str
        The name of the deck, from 1 to 100 characters after the whitespace around it is removed.
    description : str
        The text about the deck, at most 1000 characters. An empty text means no description.
    """

    model_config = ConfigDict(extra="forbid")

    title: _Title
    description: str = Field(default="", max_length=1000)


class DeckUpdate(BaseModel):
    """The body of a request that changes a deck.

    Only the fields that the client sends change. A field that is missing or ``null`` stays as it
    is, because neither the title nor the description can be null.

    Attributes
    ----------
    title : str | None
        The new name of the deck, with the same limits as in ``DeckCreate``.
    description : str | None
        The new text about the deck, at most 1000 characters.
    """

    model_config = ConfigDict(extra="forbid")

    title: _Title | None = None
    description: str | None = Field(default=None, max_length=1000)


class DeckRead(BaseModel):
    """The public view of a deck.

    Attributes
    ----------
    id : UUID
        The id of the deck.
    title : str
        The name of the deck.
    description : str
        The text about the deck. It is never null.
    created_at : datetime
        The moment of the creation, in UTC.
    """

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    title: str
    description: str
    created_at: datetime
