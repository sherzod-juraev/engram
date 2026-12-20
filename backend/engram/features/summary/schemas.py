"""Define the response bodies of the summary feature.

The schema extends the public view of a deck with two numbers. It is a response only, so it does
not forbid extra fields.
"""

from __future__ import annotations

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
