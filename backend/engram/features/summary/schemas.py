"""Define the response bodies of the summary feature.

One schema extends the public view of a deck with two numbers, and one holds the totals of the
due cards. Both are responses only, so they do not forbid extra fields.
"""

from __future__ import annotations

from pydantic import BaseModel, ConfigDict

from engram.features.decks.schemas import DeckRead


class DeckSummaryRead(DeckRead):
    """A deck with the number of its cards and the number of its due cards.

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
    card_count : int
        The number of cards in the deck. It is zero for a deck without cards.
    due_count : int
        The number of cards that are due now. It is never greater than ``card_count``.
    """

    card_count: int
    due_count: int


class DueSummaryRead(BaseModel):
    """The numbers of the due cards of a user over all the decks.

    Attributes
    ----------
    due_count : int
        The number of cards that are due now.
    deck_count : int
        The number of decks that have at least one due card.
    """

    model_config = ConfigDict(from_attributes=True)

    due_count: int
    deck_count: int
