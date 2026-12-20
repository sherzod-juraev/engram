"""Test the endpoints of the cards feature through HTTP, against a real database.

Most tests use two users, ``alice`` and ``bob``, to show that a user reaches only the cards in
the decks that the user owns.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import status
from sqlalchemy import delete, update

from engram.features.cards.models import Card
from engram.features.users.models import User

pytestmark = pytest.mark.anyio

DECK_NOT_FOUND = {"detail": "The deck was not found"}
CARD_NOT_FOUND = {"detail": "The card was not found"}


async def make_deck(client, account, title: str = "English") -> str:
    """Create a deck through the API and return its id."""
    response = await client.post("/decks", json={"title": title}, headers=account.headers)
    return str(response.json()["id"])


async def make_card(client, account, deck_id: str, front: str = "cat", back: str = "mushuk"):
    """Send a request that creates a card."""
    return await client.post(
        f"/decks/{deck_id}/cards", json={"front": front, "back": back}, headers=account.headers
    )


async def test_create_gives_a_card_in_the_initial_state_that_is_due_at_once(client, alice) -> None:
    """The answer is 201 with the text cleaned of whitespace, the deck and the initial state."""
    deck_id = await make_deck(client, alice)

    response = await make_card(client, alice, deck_id, "  cat  ", " mushuk ")

    assert response.status_code == status.HTTP_201_CREATED
    body = response.json()
    assert set(body) == {
        "id",
        "deck_id",
        "front",
        "back",
        "created_at",
        "due",
        "ease_factor",
        "interval_days",
        "repetitions",
    }
    assert (body["deck_id"], body["front"], body["back"]) == (deck_id, "cat", "mushuk")
    assert (body["ease_factor"], body["interval_days"], body["repetitions"]) == (2.5, 0, 0)
    due = datetime.fromisoformat(body["due"])
    assert due.utcoffset() == timedelta(0)
    assert abs(due - datetime.now(UTC)) < timedelta(minutes=1)


async def test_two_cards_of_a_deck_may_have_the_same_front(client, alice) -> None:
    """The answer is 201 for the second card with the same front."""
    deck_id = await make_deck(client, alice)
    await make_card(client, alice, deck_id)

    response = await make_card(client, alice, deck_id)

    assert response.status_code == status.HTTP_201_CREATED


@pytest.mark.parametrize(
    "body",
    [
        {"front": "   ", "back": "b"},
        {"front": "f", "back": ""},
        {"front": "f" * 2001, "back": "b"},
        {"front": "f", "back": "b" * 2001},
        {"front": "f"},
        {"back": "b"},
        {"front": "f", "back": "b", "due": "2030-01-01T00:00:00Z"},
        {"front": "f", "back": "b", "ease_factor": 3},
        {"front": "f", "back": "b", "deck_id": str(uuid.uuid4())},
        {"front": "f", "back": "b", "unknown": 1},
    ],
    ids=[
        "spaces only",
        "empty back",
        "long front",
        "long back",
        "missing back",
        "missing front",
        "due in the body",
        "ease factor in the body",
        "deck id in the body",
        "unknown field",
    ],
)
async def test_create_refuses_invalid_input(client, alice, body: dict[str, object]) -> None:
    """The answer is 422, also for the scheduling state, which only a review changes."""
    deck_id = await make_deck(client, alice)

    response = await client.post(f"/decks/{deck_id}/cards", json=body, headers=alice.headers)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT
    assert (await client.get(f"/decks/{deck_id}/cards", headers=alice.headers)).json()["total"] == 0


async def test_create_in_the_deck_of_another_user_gives_404_and_stores_nothing(
    client, alice, bob
) -> None:
    """A deck of another user and an unknown deck give the same 404."""
    deck_id = await make_deck(client, alice)

    foreign = await make_card(client, bob, deck_id)
    unknown = await make_card(client, bob, str(uuid.uuid4()))

    assert foreign.status_code == unknown.status_code == status.HTTP_404_NOT_FOUND
    assert foreign.json() == unknown.json() == DECK_NOT_FOUND
    assert (await client.get(f"/decks/{deck_id}/cards", headers=alice.headers)).json()["total"] == 0


async def test_list_gives_only_the_cards_of_the_deck(client, alice) -> None:
    """A deck with no card gives an empty list, and the cards of another deck do not appear."""
    first = await make_deck(client, alice, "first")
    second = await make_deck(client, alice, "second")
    empty = await make_deck(client, alice, "empty")
    await make_card(client, alice, first, "a1")
    await make_card(client, alice, first, "a2")
    await make_card(client, alice, second, "b1")

    first_cards = (await client.get(f"/decks/{first}/cards", headers=alice.headers)).json()
    empty_cards = await client.get(f"/decks/{empty}/cards", headers=alice.headers)

    assert {card["front"] for card in first_cards["items"]} == {"a1", "a2"}
    assert first_cards["total"] == 2
    assert empty_cards.status_code == status.HTTP_200_OK
    assert (empty_cards.json()["items"], empty_cards.json()["total"]) == ([], 0)


async def test_list_gives_a_page_with_the_numbers_of_the_whole_list(client, alice) -> None:
    """Three cards on pages of two: the first page is full and points to the second."""
    deck_id = await make_deck(client, alice)
    for front in ("one", "two", "three"):
        await make_card(client, alice, deck_id, front)

    response = await client.get(
        f"/decks/{deck_id}/cards", params={"page_size": 2}, headers=alice.headers
    )

    body = response.json()
    assert response.status_code == status.HTTP_200_OK
    assert set(body) == {
        "items",
        "total",
        "page",
        "page_size",
        "total_pages",
        "next_page",
        "previous_page",
    }
    assert len(body["items"]) == 2
    assert set(body["items"][0]) >= {"id", "deck_id", "front", "back", "due"}
    assert (body["total"], body["page"], body["page_size"], body["total_pages"]) == (3, 1, 2, 2)
    assert (body["next_page"], body["previous_page"]) == (2, None)


async def test_walking_the_pages_gives_every_card_once(client, alice) -> None:
    """Follow ``next_page`` until it is ``None``: no card is missing and none is repeated."""
    deck_id = await make_deck(client, alice)
    created = {
        (await make_card(client, alice, deck_id, f"card {n}")).json()["id"] for n in range(5)
    }

    seen: list[str] = []
    page: int | None = 1
    while page is not None:
        response = await client.get(
            f"/decks/{deck_id}/cards", params={"page": page, "page_size": 2}, headers=alice.headers
        )
        body = response.json()
        seen.extend(card["id"] for card in body["items"])
        page = body["next_page"]

    assert len(seen) == 5
    assert set(seen) == created


async def test_a_page_after_the_last_one_is_empty_and_not_an_error(client, alice) -> None:
    """The answer is 200 with no items, and the numbers still describe the list."""
    deck_id = await make_deck(client, alice)
    await make_card(client, alice, deck_id)

    response = await client.get(
        f"/decks/{deck_id}/cards", params={"page": 5}, headers=alice.headers
    )

    body = response.json()
    assert response.status_code == status.HTTP_200_OK
    assert body["items"] == []
    assert (body["total"], body["total_pages"], body["next_page"]) == (1, 1, None)


@pytest.mark.parametrize(
    "params",
    [{"page": 0}, {"page": "first"}, {"page_size": 0}, {"page_size": 51}],
)
async def test_list_refuses_a_page_outside_the_range(
    client, alice, params: dict[str, str | int]
) -> None:
    """The answer is 422 for a page below 1, a page size outside 1 to 50, or a word."""
    deck_id = await make_deck(client, alice)

    response = await client.get(f"/decks/{deck_id}/cards", params=params, headers=alice.headers)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


async def test_a_wrong_deck_gives_404_before_the_page_is_looked_at(client, alice, bob) -> None:
    """A foreign deck gives the same 404 for any valid page, so the page tells nothing."""
    deck_id = await make_deck(client, alice)
    await make_card(client, alice, deck_id)

    response = await client.get(
        f"/decks/{deck_id}/cards", params={"page": 1, "page_size": 1}, headers=bob.headers
    )

    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert response.json() == DECK_NOT_FOUND


async def test_list_in_the_deck_of_another_user_gives_the_same_404_as_an_unknown_deck(
    client, alice, bob
) -> None:
    """An empty list would tell that the deck exists, so the answer is 404."""
    deck_id = await make_deck(client, alice)
    await make_card(client, alice, deck_id)

    foreign = await client.get(f"/decks/{deck_id}/cards", headers=bob.headers)
    unknown = await client.get(f"/decks/{uuid.uuid4()}/cards", headers=bob.headers)

    assert foreign.status_code == unknown.status_code == status.HTTP_404_NOT_FOUND
    assert foreign.json() == unknown.json() == DECK_NOT_FOUND


async def test_read_gives_the_card_to_its_owner(client, alice) -> None:
    """The owner opens a card by its id."""
    deck_id = await make_deck(client, alice)
    created = (await make_card(client, alice, deck_id)).json()

    response = await client.get(f"/cards/{created['id']}", headers=alice.headers)

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == created


async def test_another_user_gets_the_same_404_as_for_an_unknown_card(client, alice, bob) -> None:
    """A card of another user is not revealed: the answer cannot be told from a missing card."""
    deck_id = await make_deck(client, alice)
    card_id = (await make_card(client, alice, deck_id)).json()["id"]

    foreign = await client.get(f"/cards/{card_id}", headers=bob.headers)
    unknown = await client.get(f"/cards/{uuid.uuid4()}", headers=bob.headers)

    assert foreign.status_code == unknown.status_code == status.HTTP_404_NOT_FOUND
    assert foreign.json() == unknown.json() == CARD_NOT_FOUND


async def test_another_user_cannot_change_or_delete_the_card(client, alice, bob) -> None:
    """The answers are 404, and the card of the owner stays as it was."""
    deck_id = await make_deck(client, alice)
    card = (await make_card(client, alice, deck_id)).json()
    url = f"/cards/{card['id']}"

    patched = await client.patch(url, json={"front": "Stolen"}, headers=bob.headers)
    deleted = await client.delete(url, headers=bob.headers)

    assert patched.status_code == deleted.status_code == status.HTTP_404_NOT_FOUND
    assert (await client.get(url, headers=alice.headers)).json() == card


async def test_patch_changes_only_the_sent_text_and_not_the_state(client, alice) -> None:
    """A missing field and a ``null`` field stay as they are, and the state never changes."""
    deck_id = await make_deck(client, alice)
    card = (await make_card(client, alice, deck_id)).json()
    url = f"/cards/{card['id']}"

    back_only = await client.patch(url, json={"back": "pishak"}, headers=alice.headers)
    null_front = await client.patch(url, json={"front": None}, headers=alice.headers)
    empty_body = await client.patch(url, json={}, headers=alice.headers)
    renamed = await client.patch(url, json={"front": "kitten"}, headers=alice.headers)

    assert (back_only.json()["front"], back_only.json()["back"]) == ("cat", "pishak")
    assert null_front.json()["front"] == "cat"
    assert empty_body.status_code == status.HTTP_200_OK
    assert (renamed.json()["front"], renamed.json()["back"]) == ("kitten", "pishak")
    unchanged = {key: renamed.json()[key] for key in card if key not in {"front", "back"}}
    assert unchanged == {key: card[key] for key in unchanged}


@pytest.mark.parametrize(
    "body",
    [
        {"front": "   "},
        {"back": "b" * 2001},
        {"frnt": "typo"},
        {"due": "2030-01-01T00:00:00Z"},
        {"repetitions": 5},
        {"deck_id": str(uuid.uuid4())},
    ],
    ids=["spaces only", "long back", "misspelled field", "due", "repetitions", "other deck"],
)
async def test_patch_refuses_invalid_input(client, alice, body: dict[str, object]) -> None:
    """The answer is 422. A misspelled field, the state and the deck are not ignored in silence."""
    deck_id = await make_deck(client, alice)
    card_id = (await make_card(client, alice, deck_id)).json()["id"]

    response = await client.patch(f"/cards/{card_id}", json=body, headers=alice.headers)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


async def test_delete_removes_the_card_and_keeps_the_deck(client, alice) -> None:
    """The answer is 204 without a body. A second delete gives 404, and the deck stays."""
    deck_id = await make_deck(client, alice)
    card_id = (await make_card(client, alice, deck_id)).json()["id"]
    url = f"/cards/{card_id}"

    first = await client.delete(url, headers=alice.headers)
    second = await client.delete(url, headers=alice.headers)

    assert first.status_code == status.HTTP_204_NO_CONTENT
    assert first.content == b""
    assert second.status_code == status.HTTP_404_NOT_FOUND
    assert (await client.get(f"/decks/{deck_id}", headers=alice.headers)).status_code == 200


async def test_deleting_a_deck_deletes_its_cards(client, alice) -> None:
    """The cards of a deleted deck cannot be reached any more."""
    deck_id = await make_deck(client, alice)
    card_id = (await make_card(client, alice, deck_id)).json()["id"]

    deleted = await client.delete(f"/decks/{deck_id}", headers=alice.headers)

    assert deleted.status_code == status.HTTP_204_NO_CONTENT
    assert (await client.get(f"/cards/{card_id}", headers=alice.headers)).status_code == 404
    assert (await client.get(f"/decks/{deck_id}/cards", headers=alice.headers)).status_code == 404


@pytest.mark.parametrize(
    "url", ["/cards/not-a-uuid", "/decks/not-a-uuid/cards"], ids=["card", "deck"]
)
async def test_an_id_that_is_not_a_uuid_is_refused(client, alice, url: str) -> None:
    """The answer is 422 and not a server error."""
    response = await client.get(url, headers=alice.headers)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


@pytest.mark.parametrize(
    ("method", "url", "body"),
    [
        ("POST", f"/decks/{uuid.uuid4()}/cards", {"front": "f", "back": "b"}),
        ("GET", f"/decks/{uuid.uuid4()}/cards", None),
        ("GET", f"/cards/{uuid.uuid4()}", None),
        ("PATCH", f"/cards/{uuid.uuid4()}", {"front": "f"}),
        ("DELETE", f"/cards/{uuid.uuid4()}", None),
    ],
    ids=["create", "list", "read", "patch", "delete"],
)
async def test_every_endpoint_refuses_a_request_without_a_token(
    client, method: str, url: str, body: dict[str, object] | None
) -> None:
    """The answer is 401 for each of the five endpoints."""
    response = await client.request(method, url, json=body)

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


async def test_the_token_of_a_deleted_user_cannot_create_a_card(client, session, alice) -> None:
    """The decks of a deleted user are gone, so the answer is 404 and not a server error.

    A token stays valid until it expires. Here the lookup of the deck is enough, because the
    database deleted the decks of the user together with the user.
    """
    deck_id = await make_deck(client, alice)
    await session.execute(delete(User).where(User.id == alice.id))

    response = await make_card(client, alice, deck_id)

    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert response.json() == DECK_NOT_FOUND


async def set_due(session, card_id: str, due: datetime) -> None:
    """Set the due date of a card by hand, as a review will do later."""
    await session.execute(update(Card).where(Card.id == uuid.UUID(card_id)).values(due=due))


async def due_fronts(client, account, deck_id: str, query: str = "") -> list[str]:
    """Return the fronts of the cards that the due endpoint gives."""
    response = await client.get(f"/decks/{deck_id}/cards/due{query}", headers=account.headers)
    assert response.status_code == status.HTTP_200_OK
    return [card["front"] for card in response.json()]


async def test_due_gives_a_new_card_because_it_is_due_at_once(client, alice) -> None:
    """The answer is 200 with the card in the shape of ``CardRead``."""
    deck_id = await make_deck(client, alice)
    await make_card(client, alice, deck_id, "cat", "mushuk")

    response = await client.get(f"/decks/{deck_id}/cards/due", headers=alice.headers)

    assert response.status_code == status.HTTP_200_OK
    cards = response.json()
    assert [card["front"] for card in cards] == ["cat"]
    assert set(cards[0]) == {
        "id",
        "deck_id",
        "front",
        "back",
        "created_at",
        "due",
        "ease_factor",
        "interval_days",
        "repetitions",
    }


async def test_due_gives_only_the_due_cards_the_most_overdue_first(client, session, alice) -> None:
    """A card due in the future is left out, and the others come with the oldest due date first."""
    deck_id = await make_deck(client, alice)
    now = datetime.now(UTC)
    for front, days in (("one", -1), ("ten", -10), ("tomorrow", 1), ("three", -3)):
        card_id = (await make_card(client, alice, deck_id, front)).json()["id"]
        await set_due(session, card_id, now + timedelta(days=days))

    assert await due_fronts(client, alice, deck_id) == ["ten", "three", "one"]


async def test_due_has_only_the_cards_of_the_deck(client, session, alice) -> None:
    """An older due card in another deck of the same user does not appear."""
    deck_id = await make_deck(client, alice, "English")
    other_id = await make_deck(client, alice, "German")
    await make_card(client, alice, deck_id, "english")
    other = (await make_card(client, alice, other_id, "german")).json()["id"]
    await set_due(session, other, datetime.now(UTC) - timedelta(days=30))

    assert await due_fronts(client, alice, deck_id) == ["english"]


async def test_due_gives_ten_cards_by_default_and_the_most_overdue_ones(
    client, session, alice
) -> None:
    """Without a limit the answer has ten cards, and they are the ten that waited the longest."""
    deck_id = await make_deck(client, alice)
    now = datetime.now(UTC)
    for number in range(12):
        card_id = (await make_card(client, alice, deck_id, f"card {number}")).json()["id"]
        await set_due(session, card_id, now - timedelta(days=number + 1))

    fronts = await due_fronts(client, alice, deck_id)

    assert fronts == [f"card {number}" for number in range(11, 1, -1)]


@pytest.mark.parametrize(("limit", "size"), [(1, 1), (3, 3), (20, 12)], ids=["one", "three", "max"])
async def test_due_limit_sets_the_number_of_cards(client, alice, limit: int, size: int) -> None:
    """The limit cuts the list, and the maximum of 20 is accepted."""
    deck_id = await make_deck(client, alice)
    for number in range(12):
        await make_card(client, alice, deck_id, f"card {number}")

    assert len(await due_fronts(client, alice, deck_id, f"?limit={limit}")) == size


@pytest.mark.parametrize(
    "limit", ["0", "-1", "21", "abc", ""], ids=["zero", "negative", "over", "text", "empty"]
)
async def test_due_refuses_a_limit_out_of_range(client, alice, limit: str) -> None:
    """A limit below 1, above 20 or not a number gives 422, and nothing is cut silently."""
    deck_id = await make_deck(client, alice)

    response = await client.get(f"/decks/{deck_id}/cards/due?limit={limit}", headers=alice.headers)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


async def test_due_ignores_a_moment_that_the_client_sends(client, session, alice) -> None:
    """The server clock decides, so a client cannot see the cards that are not due yet."""
    deck_id = await make_deck(client, alice)
    card_id = (await make_card(client, alice, deck_id, "later")).json()["id"]
    await set_due(session, card_id, datetime.now(UTC) + timedelta(days=5))
    future = (datetime.now(UTC) + timedelta(days=30)).isoformat().replace("+", "%2B")

    assert await due_fronts(client, alice, deck_id, f"?now={future}") == []


async def test_due_is_an_empty_list_for_a_deck_without_due_cards(client, alice) -> None:
    """A deck of the user with no due card gives 200 and an empty list, not 404."""
    deck_id = await make_deck(client, alice)

    response = await client.get(f"/decks/{deck_id}/cards/due", headers=alice.headers)

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == []


async def test_due_of_a_foreign_deck_is_the_same_404_as_an_unknown_deck(client, alice, bob) -> None:
    """Bob cannot read the due cards of the deck of Alice, and cannot tell that it exists."""
    deck_id = await make_deck(client, alice)
    await make_card(client, alice, deck_id)

    foreign = await client.get(f"/decks/{deck_id}/cards/due", headers=bob.headers)
    unknown = await client.get(f"/decks/{uuid.uuid4()}/cards/due", headers=bob.headers)

    assert foreign.status_code == unknown.status_code == status.HTTP_404_NOT_FOUND
    assert foreign.json() == unknown.json() == DECK_NOT_FOUND


async def test_due_needs_a_token_and_a_valid_deck_id(client, alice) -> None:
    """No token gives 401, and an id that is not a UUID gives 422."""
    deck_id = await make_deck(client, alice)

    assert (
        await client.get(f"/decks/{deck_id}/cards/due")
    ).status_code == status.HTTP_401_UNAUTHORIZED
    bad_id = await client.get("/decks/not-a-uuid/cards/due", headers=alice.headers)
    assert bad_id.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT
