"""Test the service of the summary feature against a real database."""

from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import TYPE_CHECKING

import pytest
from sqlalchemy import event

from engram.core.pagination import PageParams
from engram.features.cards.models import Card
from engram.features.decks.models import Deck
from engram.features.decks.service import list_decks
from engram.features.summary.service import DueTotals, count_due, list_deck_summaries
from engram.features.users.models import User
from tests.helpers import new_email

if TYPE_CHECKING:
    import uuid

    from engram.features.summary.service import DeckSummary

pytestmark = pytest.mark.anyio

NOW = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)

# One page that is large enough for every deck of a test.
ALL = PageParams(page=1, page_size=50)


async def list_summaries(
    session, owner_id: uuid.UUID, params: PageParams = ALL
) -> list[DeckSummary]:
    """List the summaries of a page at the fixed moment ``NOW``, without the total."""
    items, _ = await list_deck_summaries(session, owner_id, params, now=NOW)
    return list(items)


async def make_user(session) -> uuid.UUID:
    """Insert a user and return its id."""
    user = User(email=new_email(), password_hash="hash")
    session.add(user)
    await session.flush()
    return user.id


async def make_deck(
    session, owner_id: uuid.UUID, title: str, created_at: datetime | None = None
) -> uuid.UUID:
    """Insert a deck and return its id.

    The tests run in one transaction, in which ``now()`` does not change, so a test of the order
    sets the time of creation itself.
    """
    deck = Deck(owner_id=owner_id, title=title, description="", created_at=created_at or NOW)
    session.add(deck)
    await session.flush()
    return deck.id


async def add_cards(session, deck_id: uuid.UUID, *due_dates: datetime) -> None:
    """Insert one card for each due date."""
    for due in due_dates:
        session.add(
            Card(
                deck_id=deck_id,
                front="front",
                back="back",
                ease_factor=2.5,
                interval_days=0,
                repetitions=0,
                due=due,
            )
        )
    await session.flush()


async def test_counts_the_cards_and_the_due_cards_of_each_deck(session) -> None:
    """Each deck has its own numbers: two of three cards of one deck, one of one of the other."""
    owner_id = await make_user(session)
    english = await make_deck(session, owner_id, "English", NOW)
    biology = await make_deck(session, owner_id, "Biology", NOW - timedelta(days=1))
    await add_cards(session, english, NOW - timedelta(days=2), NOW, NOW + timedelta(days=3))
    await add_cards(session, biology, NOW - timedelta(hours=1))

    summaries = await list_summaries(session, owner_id)

    counts = {s.title: (s.card_count, s.due_count) for s in summaries}
    assert counts == {"English": (3, 2), "Biology": (1, 1)}


async def test_a_deck_without_cards_is_listed_with_zeros(session) -> None:
    """A left join keeps the deck. An inner join would drop it from the list."""
    owner_id = await make_user(session)
    await make_deck(session, owner_id, "Empty")

    summaries = await list_summaries(session, owner_id)

    assert [(s.title, s.card_count, s.due_count) for s in summaries] == [("Empty", 0, 0)]


async def test_a_card_due_exactly_now_is_due_and_a_later_one_is_not(session) -> None:
    """The boundary is included, as in the list of the due cards."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id, "English")
    await add_cards(session, deck_id, NOW, NOW + timedelta(microseconds=1))

    (summary,) = await list_summaries(session, owner_id)

    assert (summary.card_count, summary.due_count) == (2, 1)


async def test_the_current_time_is_the_default_moment(session) -> None:
    """Without ``now``, a card of the past is due and a card of the far future is not."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id, "English")
    await add_cards(
        session, deck_id, datetime.now(UTC) - timedelta(days=1), NOW + timedelta(days=9999)
    )

    (summary,), _ = await list_deck_summaries(session, owner_id, ALL)

    assert (summary.card_count, summary.due_count) == (2, 1)


async def test_the_fields_of_the_deck_are_returned(session) -> None:
    """The summary carries the columns of the deck, so a schema can show the deck itself."""
    owner_id = await make_user(session)
    deck = Deck(owner_id=owner_id, title="English", description="Words", created_at=NOW)
    session.add(deck)
    await session.flush()

    (summary,) = await list_summaries(session, owner_id)

    assert summary.id == deck.id
    assert (summary.title, summary.description, summary.created_at) == ("English", "Words", NOW)


async def test_the_decks_are_ordered_from_the_newest_to_the_oldest(session) -> None:
    """The order is the one of the list of the decks."""
    owner_id = await make_user(session)
    await make_deck(session, owner_id, "old", NOW - timedelta(days=2))
    await make_deck(session, owner_id, "new", NOW)
    await make_deck(session, owner_id, "middle", NOW - timedelta(days=1))

    summaries = await list_summaries(session, owner_id)

    assert [s.title for s in summaries] == ["new", "middle", "old"]


async def test_the_decks_and_the_cards_of_another_user_are_not_counted(session) -> None:
    """A user sees only own decks, and the cards of other decks never enter the counts."""
    alice = await make_user(session)
    bob = await make_user(session)
    alice_deck = await make_deck(session, alice, "English")
    bob_deck = await make_deck(session, bob, "English")
    await add_cards(session, alice_deck, NOW)
    await add_cards(session, bob_deck, NOW, NOW, NOW)

    alice_summaries = await list_summaries(session, alice)
    bob_summaries = await list_summaries(session, bob)

    assert [(s.id, s.card_count, s.due_count) for s in alice_summaries] == [(alice_deck, 1, 1)]
    assert [(s.id, s.card_count, s.due_count) for s in bob_summaries] == [(bob_deck, 3, 3)]


async def test_a_user_without_decks_gets_an_empty_list(session) -> None:
    """No deck is not an error."""
    owner_id = await make_user(session)

    assert await list_summaries(session, owner_id) == []


async def test_the_number_of_queries_does_not_depend_on_the_number_of_decks(
    session, connection
) -> None:
    """Two queries for three decks and two queries for one deck: the page and the total.

    There is no query for each deck.
    """
    owner_id = await make_user(session)
    first = await make_deck(session, owner_id, "one")
    await add_cards(session, first, NOW)
    statements: list[str] = []

    def record(conn, cursor, statement, parameters, context, executemany) -> None:
        statements.append(statement)

    event.listen(connection.sync_connection, "before_cursor_execute", record)
    try:
        await list_summaries(session, owner_id)
        queries_for_one_deck = len(statements)
        for title in ("two", "three"):
            deck_id = await make_deck(session, owner_id, title)
            await add_cards(session, deck_id, NOW)
        statements.clear()
        await list_summaries(session, owner_id)
    finally:
        event.remove(connection.sync_connection, "before_cursor_execute", record)

    assert queries_for_one_deck == 2
    assert len(statements) == 2


async def test_a_page_holds_the_decks_that_it_is_asked_for_and_the_total_counts_decks(
    session,
) -> None:
    """The total is the number of decks, not the number of rows of the join with the cards."""
    owner_id = await make_user(session)
    for day in range(1, 4):
        deck_id = await make_deck(session, owner_id, f"deck {day}", NOW - timedelta(days=4 - day))
        await add_cards(session, deck_id, NOW, NOW, NOW, NOW)

    first, total = await list_deck_summaries(
        session, owner_id, PageParams(page=1, page_size=2), now=NOW
    )
    second, _ = await list_deck_summaries(
        session, owner_id, PageParams(page=2, page_size=2), now=NOW
    )
    beyond, beyond_total = await list_deck_summaries(
        session, owner_id, PageParams(page=3, page_size=2), now=NOW
    )

    assert [s.title for s in first] == ["deck 3", "deck 2"]
    assert [s.title for s in second] == ["deck 1"]
    assert total == 3
    assert [s.card_count for s in first] == [4, 4]
    assert (beyond, beyond_total) == ([], 3)


async def test_a_page_has_the_same_decks_and_total_as_the_page_of_the_list_of_decks(
    session,
) -> None:
    """The two lists agree: the same decks on the same page and the same total."""
    owner_id = await make_user(session)
    for number in range(5):
        deck_id = await make_deck(session, owner_id, f"deck {number}")
        await add_cards(session, deck_id, *([NOW] * number))
    params = PageParams(page=2, page_size=2)

    decks, decks_total = await list_decks(session, owner_id, params)
    page, page_total = await list_deck_summaries(session, owner_id, params, now=NOW)

    assert [s.id for s in page] == [d.id for d in decks]
    assert page_total == decks_total == 5


async def test_the_number_of_queries_does_not_depend_on_the_page_size(session, connection) -> None:
    """A page of one deck and a page of fifty decks both need the page query and the total."""
    owner_id = await make_user(session)
    for number in range(3):
        deck_id = await make_deck(session, owner_id, f"deck {number}")
        await add_cards(session, deck_id, NOW)
    statements: list[str] = []

    def record(conn, cursor, statement, parameters, context, executemany) -> None:
        statements.append(statement)

    event.listen(connection.sync_connection, "before_cursor_execute", record)
    try:
        await list_summaries(session, owner_id, PageParams(page=1, page_size=1))
        queries_for_a_small_page = len(statements)
        statements.clear()
        await list_summaries(session, owner_id, PageParams(page=1, page_size=50))
    finally:
        event.remove(connection.sync_connection, "before_cursor_execute", record)

    assert queries_for_a_small_page == len(statements) == 2


async def test_due_only_keeps_the_decks_with_a_due_card_and_all_their_cards(session) -> None:
    """A deck without a due card is left out. ``card_count`` still counts the other cards."""
    owner_id = await make_user(session)
    english = await make_deck(session, owner_id, "English")
    later = await make_deck(session, owner_id, "Later")
    await make_deck(session, owner_id, "Empty")
    await add_cards(session, english, NOW, NOW + timedelta(days=1))
    await add_cards(session, later, NOW + timedelta(days=1))

    items, total = await list_deck_summaries(session, owner_id, ALL, due_only=True, now=NOW)

    assert [(s.title, s.card_count, s.due_count) for s in items] == [("English", 2, 1)]
    assert total == 1


async def test_due_only_filters_before_the_page_is_cut(session) -> None:
    """A due deck that is old is on the first page, although newer decks have nothing due."""
    owner_id = await make_user(session)
    old = await make_deck(session, owner_id, "old", NOW - timedelta(days=2))
    await make_deck(session, owner_id, "new", NOW)
    await add_cards(session, old, NOW)

    items, total = await list_deck_summaries(
        session, owner_id, PageParams(page=1, page_size=1), due_only=True, now=NOW
    )

    assert [s.title for s in items] == ["old"]
    assert total == 1


async def test_counts_the_due_cards_over_the_decks_of_the_user_only(session) -> None:
    """The boundary is included, and the cards of another user are not counted."""
    alice = await make_user(session)
    bob = await make_user(session)
    first = await make_deck(session, alice, "one")
    second = await make_deck(session, alice, "two")
    later = await make_deck(session, alice, "later")
    await add_cards(session, first, NOW, NOW - timedelta(days=1))
    await add_cards(session, second, NOW)
    await add_cards(session, later, NOW + timedelta(microseconds=1))
    await add_cards(session, await make_deck(session, bob, "bob"), NOW)

    assert await count_due(session, alice, now=NOW) == DueTotals(due_count=3, deck_count=2)


async def test_a_user_without_due_cards_has_zeros(session) -> None:
    """Nothing due is not an error."""
    owner_id = await make_user(session)
    await make_deck(session, owner_id, "Empty")

    assert await count_due(session, owner_id, now=NOW) == DueTotals(due_count=0, deck_count=0)
    assert await list_deck_summaries(session, owner_id, ALL, due_only=True, now=NOW) == ([], 0)
