"""Define the request and response bodies of the cards feature.

The schemas are separate from the model ``Card``, as in the decks feature. A response schema
lists the fields that may leave the server. A request schema refuses a field that it does not
declare, so a client cannot send ``deck_id`` or a scheduling field such as ``due`` and have it
ignored in silence. The status is 422. Only a review changes the scheduling state.
"""

from __future__ import annotations

from datetime import datetime
from typing import Annotated
from uuid import UUID

from pydantic import BaseModel, ConfigDict, StringConstraints

# The whitespace around a text is removed before the length is checked, so a text of spaces only
# is refused. The same limit is in the model and the check constraints of the table.
_Text = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]


class CardCreate(BaseModel):
    """The body of a request that creates a card.

    The deck comes from the path, and the scheduling state is set by the scheduler, so the body
    has only the text of the card.

    Attributes
    ----------
    front : str
        The question side, from 1 to 2000 characters after the whitespace around it is removed.
    back : str
        The answer side, with the same limits as the front.
    """

    model_config = ConfigDict(extra="forbid")

    front: _Text
    back: _Text


class CardUpdate(BaseModel):
    """The body of a request that changes the text of a card.

    Only the fields that the client sends change. A field that is missing or ``null`` stays as it
    is, because neither side of a card can be null. A card does not move to another deck, and the
    scheduling state is not changed here.

    Attributes
    ----------
    front : str | None
        The new question side, with the same limits as in ``CardCreate``.
    back : str | None
        The new answer side, with the same limits as in ``CardCreate``.
    """

    model_config = ConfigDict(extra="forbid")

    front: _Text | None = None
    back: _Text | None = None


class CardRead(BaseModel):
    """The public view of a card.

    The scheduling fields are shown, so that the client can show when a card is due and, later,
    explain why. The client cannot change them.

    Attributes
    ----------
    id : UUID
        The id of the card.
    deck_id : UUID
        The id of the deck of the card.
    front : str
        The question side.
    back : str
        The answer side.
    created_at : datetime
        The moment of the creation, in UTC.
    due : datetime
        The moment when the card must be reviewed, in UTC.
    ease_factor : float
        How easy the card is. A larger value makes the intervals grow faster.
    interval_days : int
        The number of whole days between the last review and the due date.
    repetitions : int
        The number of successful reviews in a row.
    """

    model_config = ConfigDict(from_attributes=True)

    id: UUID
    deck_id: UUID
    front: str
    back: str
    created_at: datetime
    due: datetime
    ease_factor: float
    interval_days: int
    repetitions: int
