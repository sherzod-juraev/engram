"""Test the service functions of the cards feature against a real database."""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import event, text

from engram.core.pagination import PageParams
from engram.features.cards.models import Card
from engram.features.cards.service import (
    create_card,
    delete_card,
    get_card,
    get_card_for_update,
    list_cards,
    list_due_cards,
    update_card,
)
from engram.features.decks.service import create_deck, get_deck
from engram.features.users.models import User
from tests.helpers import new_email

pytestmark = pytest.mark.anyio

NOW = datetime(2026, 1, 1, 12, 0, tzinfo=UTC)

# One page that is large enough for every card of a test.
ALL = PageParams(page=1, page_size=50)


async def make_user(session) -> uuid.UUID:
    """Insert a user and return its id."""
    user = User(email=new_email(), password_hash="hash")
    session.add(user)
    await session.flush()
    return user.id


async def make_deck(session, owner_id: uuid.UUID, title: str = "English") -> uuid.UUID:
    """Create a deck through the service of decks and return its id."""
    return (await create_deck(session, owner_id, title, "")).id


async def add_card(session, deck_id: uuid.UUID, front: str, created_at: datetime) -> Card:
    """Insert a card with the given time of creation.

    The tests run in one transaction, in which ``now()`` does not change, so a test of the order
    sets the time itself.
    """
    card = Card(
        deck_id=deck_id,
        front=front,
        back="back",
        ease_factor=2.5,
        interval_days=0,
        repetitions=0,
        due=NOW,
        created_at=created_at,
    )
    session.add(card)
    await session.flush()
    return card


async def test_create_card_starts_in_the_initial_state_and_is_due_at_once(session) -> None:
    """The state is the one of a new card: ease 2.5, no interval, no repetitions, due now."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)

    card = await create_card(session, owner_id, deck_id, "cat", "mushuk", now=NOW)

    assert card is not None
    assert (card.deck_id, card.front, card.back) == (deck_id, "cat", "mushuk")
    assert (card.ease_factor, card.interval_days, card.repetitions) == (2.5, 0, 0)
    assert card.due == NOW
    assert card.created_at.tzinfo is not None


async def test_create_card_uses_the_current_time_by_default(session) -> None:
    """Without ``now`` the card is due at the moment of the call, in UTC."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)

    card = await create_card(session, owner_id, deck_id, "cat", "mushuk")

    assert card is not None
    assert card.due.utcoffset() == timedelta(0)
    assert abs(card.due - datetime.now(UTC)) < timedelta(minutes=1)


async def test_create_card_refuses_a_deck_of_another_user_and_stores_nothing(session) -> None:
    """The result is ``None`` for a foreign deck and for an unknown deck, and no card appears."""
    owner_id = await make_user(session)
    other_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)

    assert await create_card(session, other_id, deck_id, "cat", "mushuk") is None
    assert await create_card(session, owner_id, uuid.uuid4(), "cat", "mushuk") is None
    assert await list_cards(session, owner_id, deck_id, ALL) == ([], 0)


async def test_list_cards_gives_the_cards_of_the_deck_newest_first(session) -> None:
    """The list has only the cards of the deck, in the order of ``created_at``, newest first."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id, "first")
    other_deck_id = await make_deck(session, owner_id, "second")
    for day, front in [(1, "old"), (3, "newest"), (2, "middle")]:
        await add_card(session, deck_id, front, datetime(2026, 1, day, tzinfo=UTC))
    await add_card(session, other_deck_id, "foreign", datetime(2026, 1, 9, tzinfo=UTC))

    result = await list_cards(session, owner_id, deck_id, ALL)

    assert result is not None
    cards, total = result
    assert [card.front for card in cards] == ["newest", "middle", "old"]
    assert total == 3


async def test_an_empty_deck_is_not_the_same_as_a_missing_deck(session) -> None:
    """A deck with no card gives an empty list, and a deck that is not the user's gives ``None``."""
    owner_id = await make_user(session)
    other_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)

    assert await list_cards(session, owner_id, deck_id, ALL) == ([], 0)
    assert await list_cards(session, other_id, deck_id, ALL) is None
    assert await list_cards(session, owner_id, uuid.uuid4(), ALL) is None


async def add_cards(session, deck_id: uuid.UUID, count: int) -> None:
    """Insert cards "card 1" to "card N", where a higher number is a newer card."""
    for day in range(1, count + 1):
        await add_card(session, deck_id, f"card {day}", datetime(2026, 1, day, tzinfo=UTC))


async def test_list_cards_takes_the_page_that_is_asked_for(session) -> None:
    """A page skips the cards of the earlier pages and holds at most ``page_size`` cards."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    await add_cards(session, deck_id, 5)

    pages = []
    for page in (1, 2, 3, 4):
        result = await list_cards(session, owner_id, deck_id, PageParams(page=page, page_size=2))
        assert result is not None
        pages.append(result)

    assert [[card.front for card in cards] for cards, _ in pages] == [
        ["card 5", "card 4"],
        ["card 3", "card 2"],
        ["card 1"],
        [],
    ]
    assert [total for _, total in pages] == [5, 5, 5, 5]


async def test_the_total_counts_only_the_cards_of_the_deck(session) -> None:
    """The cards of another deck of the same user are not counted."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id, "first")
    other_deck_id = await make_deck(session, owner_id, "second")
    await add_cards(session, deck_id, 2)
    await add_cards(session, other_deck_id, 4)

    result = await list_cards(session, owner_id, deck_id, ALL)

    assert result is not None
    assert result[1] == 2


async def test_cards_with_the_same_time_keep_one_order_over_all_the_pages(session) -> None:
    """The second key of the order is ``id``, so equal times cannot move a card between pages."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    for number in range(6):
        await add_card(session, deck_id, f"card {number}", NOW)

    seen: list[uuid.UUID] = []
    for page in range(1, 7):
        result = await list_cards(session, owner_id, deck_id, PageParams(page=page, page_size=1))
        assert result is not None
        seen.extend(card.id for card in result[0])

    assert seen == sorted(seen)
    assert len(set(seen)) == 6


async def test_the_number_of_queries_does_not_depend_on_the_page_size(session, connection) -> None:
    """The deck, the page and the total: three queries for a page of one card and of fifty."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    await add_cards(session, deck_id, 3)
    statements: list[str] = []

    def record(conn, cursor, statement, parameters, context, executemany) -> None:
        statements.append(statement)

    event.listen(connection.sync_connection, "before_cursor_execute", record)
    try:
        await list_cards(session, owner_id, deck_id, PageParams(page=1, page_size=1))
        queries_for_a_small_page = len(statements)
        statements.clear()
        await list_cards(session, owner_id, deck_id, PageParams(page=1, page_size=50))
    finally:
        event.remove(connection.sync_connection, "before_cursor_execute", record)

    assert queries_for_a_small_page == len(statements) == 3


async def test_get_card_finds_only_a_card_of_the_owner(session) -> None:
    """A card of another user and an unknown id both give ``None``."""
    owner_id = await make_user(session)
    other_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    card = await create_card(session, owner_id, deck_id, "cat", "mushuk")
    assert card is not None

    assert await get_card(session, owner_id, card.id) is card
    assert await get_card(session, other_id, card.id) is None
    assert await get_card(session, owner_id, uuid.uuid4()) is None


async def test_update_card_changes_only_the_given_text_and_not_the_state(session) -> None:
    """``None`` leaves a side as it is, and the scheduling state never changes."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    card = await create_card(session, owner_id, deck_id, "cat", "mushuk", now=NOW)
    assert card is not None

    await update_card(session, card, back="pishak")
    assert (card.front, card.back) == ("cat", "pishak")

    await update_card(session, card, front="kitten")
    assert (card.front, card.back) == ("kitten", "pishak")
    assert (card.ease_factor, card.interval_days, card.repetitions, card.due) == (2.5, 0, 0, NOW)


async def test_delete_card_removes_the_card_and_keeps_the_deck(session) -> None:
    """After the delete the card cannot be found, and its deck is still there."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    card = await create_card(session, owner_id, deck_id, "cat", "mushuk")
    assert card is not None
    card_id = card.id

    await delete_card(session, card)

    assert await get_card(session, owner_id, card_id) is None
    assert await get_deck(session, owner_id, deck_id) is not None


async def add_due_card(
    session, deck_id: uuid.UUID, front: str, due: datetime, card_id: uuid.UUID | None = None
) -> Card:
    """Insert a card with the given due date, and with the given id when the order depends on it."""
    card = Card(
        id=card_id or uuid.uuid4(),
        deck_id=deck_id,
        front=front,
        back="back",
        ease_factor=2.5,
        interval_days=0,
        repetitions=0,
        due=due,
    )
    session.add(card)
    await session.flush()
    return card


async def test_list_due_cards_has_the_cards_that_are_due_at_the_moment_or_before_it(
    session,
) -> None:
    """The boundary is included: a card due at ``now`` is due, and one a moment later is not."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    await add_due_card(session, deck_id, "past", NOW - timedelta(days=3))
    await add_due_card(session, deck_id, "exact", NOW)
    await add_due_card(session, deck_id, "later", NOW + timedelta(microseconds=1))
    await add_due_card(session, deck_id, "tomorrow", NOW + timedelta(days=1))

    cards = await list_due_cards(session, owner_id, deck_id, limit=10, now=NOW)

    assert cards is not None
    assert {card.front for card in cards} == {"past", "exact"}


async def test_list_due_cards_gives_the_most_overdue_first(session) -> None:
    """The order is the due date, the oldest first, and not the order of creation."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    await add_due_card(session, deck_id, "one day", NOW - timedelta(days=1))
    await add_due_card(session, deck_id, "ten days", NOW - timedelta(days=10))
    await add_due_card(session, deck_id, "three days", NOW - timedelta(days=3))

    cards = await list_due_cards(session, owner_id, deck_id, limit=10, now=NOW)

    assert cards is not None
    assert [card.front for card in cards] == ["ten days", "three days", "one day"]


async def test_list_due_cards_orders_equal_due_dates_by_id(session) -> None:
    """Two cards with the same due date are ordered by id, whatever the order of insertion."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    low = uuid.UUID(int=1)
    high = uuid.UUID(int=2)
    await add_due_card(session, deck_id, "high", NOW, card_id=high)
    await add_due_card(session, deck_id, "low", NOW, card_id=low)

    cards = await list_due_cards(session, owner_id, deck_id, limit=10, now=NOW)

    assert cards is not None
    assert [card.id for card in cards] == [low, high]


async def test_list_due_cards_keeps_the_most_overdue_cards_when_the_limit_cuts_the_list(
    session,
) -> None:
    """With a limit of two, the two cards that waited the longest are the ones that remain."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    for days in (1, 5, 3, 9, 7):
        await add_due_card(session, deck_id, f"{days} days", NOW - timedelta(days=days))

    cards = await list_due_cards(session, owner_id, deck_id, limit=2, now=NOW)

    assert cards is not None
    assert [card.front for card in cards] == ["9 days", "7 days"]


async def test_list_due_cards_has_only_the_cards_of_the_deck(session) -> None:
    """A due card of another deck, even of the same user and even older, does not appear."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id, "English")
    other_id = await make_deck(session, owner_id, "German")
    await add_due_card(session, deck_id, "english", NOW - timedelta(days=1))
    await add_due_card(session, other_id, "german", NOW - timedelta(days=30))

    cards = await list_due_cards(session, owner_id, deck_id, limit=10, now=NOW)

    assert cards is not None
    assert [card.front for card in cards] == ["english"]


async def test_list_due_cards_is_none_for_a_foreign_or_unknown_deck_and_empty_for_no_card(
    session,
) -> None:
    """``None`` means that the deck is not the user's. An empty list means that no card is due."""
    owner_id = await make_user(session)
    other_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    await add_due_card(session, deck_id, "future", NOW + timedelta(days=1))

    assert await list_due_cards(session, other_id, deck_id, limit=10, now=NOW) is None
    assert await list_due_cards(session, owner_id, uuid.uuid4(), limit=10, now=NOW) is None
    assert await list_due_cards(session, owner_id, deck_id, limit=10, now=NOW) == []


async def test_list_due_cards_uses_the_current_time_by_default(session) -> None:
    """Without ``now`` the clock decides: a card due a minute ago is due, one in a minute is not."""
    owner_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    current = datetime.now(UTC)
    await add_due_card(session, deck_id, "ago", current - timedelta(minutes=1))
    await add_due_card(session, deck_id, "ahead", current + timedelta(minutes=1))

    cards = await list_due_cards(session, owner_id, deck_id, limit=10)

    assert cards is not None
    assert [card.front for card in cards] == ["ago"]


async def test_get_card_for_update_finds_only_a_card_of_the_owner(session) -> None:
    """The answer for a card of another user is the same as for a card that does not exist."""
    owner_id = await make_user(session)
    other_id = await make_user(session)
    deck_id = await make_deck(session, owner_id)
    card = await add_card(session, deck_id, "cat", NOW)

    assert await get_card_for_update(session, owner_id, card.id) is card
    assert await get_card_for_update(session, other_id, card.id) is None
    assert await get_card_for_update(session, owner_id, uuid.uuid4()) is None


async def test_get_card_for_update_locks_the_row(session, connection) -> None:
    """The query ends with ``FOR UPDATE``, which is what makes a second request wait.

    The statements of the connection are recorded, because the lock itself cannot be seen from
    one transaction. The test of the two connections in ``test_concurrency`` shows the waiting.
    """
    owner_id = await make_user(session)
    card = await add_card(session, await make_deck(session, owner_id), "cat", NOW)
    statements: list[str] = []

    def record(conn, cursor, statement, parameters, context, executemany) -> None:
        statements.append(statement)

    event.listen(connection.sync_connection, "before_cursor_execute", record)
    try:
        await get_card_for_update(session, owner_id, card.id)
    finally:
        event.remove(connection.sync_connection, "before_cursor_execute", record)

    assert any(statement.rstrip().endswith("FOR UPDATE") for statement in statements)


async def test_get_card_for_update_gives_the_state_that_is_in_the_database(session) -> None:
    """A card that the session loaded earlier gets the values that the database has now.

    Another request may have changed the card while this one waited for the lock. Without
    ``populate_existing`` the session would keep its older copy and the review would start from
    a state that is no longer true. The test changes the row with plain SQL to play that request.
    """
    owner_id = await make_user(session)
    card = await add_card(session, await make_deck(session, owner_id), "cat", NOW)
    assert card.interval_days == 0
    await session.execute(
        text("UPDATE cards SET interval_days = 9 WHERE id = :id"), {"id": card.id}
    )

    locked = await get_card_for_update(session, owner_id, card.id)

    assert locked is card
    assert card.interval_days == 9
