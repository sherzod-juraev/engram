"""Test the endpoint of the reviews feature through HTTP, against a real database.

The tests use two users, ``alice`` and ``bob``, to show that a user reviews only the cards in the
decks that the user owns.
"""

from __future__ import annotations

import uuid
from datetime import UTC, datetime, timedelta

import pytest
from fastapi import status
from sqlalchemy import func, select, update

from engram.features.cards.models import Card
from engram.features.reviews.models import Review

pytestmark = pytest.mark.anyio

CARD_NOT_FOUND = {"detail": "The card was not found"}
DAY = timedelta(days=1)


async def make_card(client, account, front: str = "cat") -> str:
    """Create a deck and a card in it through the API, and return the id of the card."""
    deck = await client.post("/decks", json={"title": "English"}, headers=account.headers)
    created = await client.post(
        f"/decks/{deck.json()['id']}/cards",
        json={"front": front, "back": "mushuk"},
        headers=account.headers,
    )
    return str(created.json()["id"])


async def review(client, account, card_id: str, body: object = None):
    """Send a request that reviews a card, with the grade ``good`` unless a body is given."""
    return await client.post(
        f"/cards/{card_id}/reviews",
        json={"grade": "good"} if body is None else body,
        headers=account.headers,
    )


async def count_reviews(session, card_id: str) -> int:
    """Count the reviews of a card."""
    count = await session.scalar(
        select(func.count()).select_from(Review).where(Review.card_id == uuid.UUID(card_id))
    )
    return int(count)


async def test_review_gives_201_and_the_new_state_of_the_card(client, session, alice) -> None:
    """The answer is the card with its new state, and the due date comes from the server clock."""
    card_id = await make_card(client, alice)
    started = datetime.now(UTC)

    response = await review(client, alice, card_id)

    finished = datetime.now(UTC)
    assert response.status_code == status.HTTP_201_CREATED
    body = response.json()
    assert body["id"] == card_id
    assert (body["ease_factor"], body["interval_days"], body["repetitions"]) == (2.5, 1, 1)
    assert started + DAY <= datetime.fromisoformat(body["due"]) <= finished + DAY
    assert await count_reviews(session, card_id) == 1


async def test_the_answer_is_the_same_as_reading_the_card_afterwards(client, alice) -> None:
    """The review answers with the saved card, so the client needs no second request."""
    card_id = await make_card(client, alice)

    response = await review(client, alice, card_id, {"grade": "easy"})
    read = await client.get(f"/cards/{card_id}", headers=alice.headers)

    assert response.json() == read.json()
    assert read.json()["ease_factor"] == 2.6


async def test_a_second_review_at_once_gives_409_and_changes_nothing(
    client, session, alice
) -> None:
    """After a review the card is not due, so a second request is refused."""
    card_id = await make_card(client, alice)
    first = await review(client, alice, card_id)

    second = await review(client, alice, card_id)

    assert second.status_code == status.HTTP_409_CONFLICT
    assert second.json() == {"detail": "The card is not due yet"}
    assert await count_reviews(session, card_id) == 1
    assert (await client.get(f"/cards/{card_id}", headers=alice.headers)).json() == first.json()


async def test_a_card_that_is_due_again_builds_on_the_last_review(client, session, alice) -> None:
    """The second ``good`` in a row, given when the card is due, has an interval of 6 days."""
    card_id = await make_card(client, alice)
    await review(client, alice, card_id)
    past = datetime.now(UTC) - DAY
    await session.execute(update(Card).where(Card.id == uuid.UUID(card_id)).values(due=past))

    second = await review(client, alice, card_id)

    assert second.json()["interval_days"] == 6
    assert second.json()["repetitions"] == 2


async def test_a_reviewed_card_leaves_the_list_of_the_due_cards(client, alice) -> None:
    """A new card is due at once, and after a review it is due in a day, so it is not listed."""
    deck = await client.post("/decks", json={"title": "English"}, headers=alice.headers)
    deck_id = deck.json()["id"]
    created = await client.post(
        f"/decks/{deck_id}/cards", json={"front": "cat", "back": "mushuk"}, headers=alice.headers
    )
    card_id = created.json()["id"]
    due_url = f"/decks/{deck_id}/cards/due"
    before = await client.get(due_url, headers=alice.headers)
    assert [card["id"] for card in before.json()] == [card_id]

    await review(client, alice, card_id)

    after = await client.get(due_url, headers=alice.headers)
    assert after.json() == []


async def test_a_card_of_another_user_and_an_unknown_card_give_the_same_404(
    client, session, alice, bob
) -> None:
    """The answer does not tell whether the id exists, and nothing is written."""
    card_id = await make_card(client, alice)
    before = await client.get(f"/cards/{card_id}", headers=alice.headers)

    foreign = await review(client, bob, card_id)
    unknown = await review(client, alice, str(uuid.uuid4()))

    assert foreign.status_code == status.HTTP_404_NOT_FOUND
    assert foreign.json() == unknown.json() == CARD_NOT_FOUND
    assert unknown.status_code == status.HTTP_404_NOT_FOUND
    assert await count_reviews(session, card_id) == 0
    assert (await client.get(f"/cards/{card_id}", headers=alice.headers)).json() == before.json()


async def test_a_request_without_a_token_is_refused(client, alice) -> None:
    """Every endpoint needs a bearer token."""
    card_id = await make_card(client, alice)

    response = await client.post(f"/cards/{card_id}/reviews", json={"grade": "good"})

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


@pytest.mark.parametrize(
    "body",
    [
        {},
        {"grade": None},
        {"grade": ""},
        {"grade": "GOOD"},
        {"grade": "excellent"},
        {"grade": 4},
        {"grade": "good", "due": "2030-01-01T00:00:00Z"},
        {"grade": "good", "ease_factor": 3.0},
        {"grade": "good", "interval_days": 100},
        {"grade": "good", "card_id": "3f2b8c1e-6d1a-4c53-9f0e-2a7d5b9c1e44"},
    ],
    ids=[
        "no grade",
        "null",
        "empty",
        "upper case",
        "unknown name",
        "number",
        "due",
        "ease factor",
        "interval",
        "card id",
    ],
)
async def test_a_bad_body_gives_422_and_changes_nothing(client, session, alice, body) -> None:
    """The client sends only a known grade, and the server decides the rest."""
    card_id = await make_card(client, alice)
    before = await client.get(f"/cards/{card_id}", headers=alice.headers)

    response = await review(client, alice, card_id, body)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT
    assert await count_reviews(session, card_id) == 0
    assert (await client.get(f"/cards/{card_id}", headers=alice.headers)).json() == before.json()


async def test_an_id_that_is_not_a_uuid_gives_422(client, alice) -> None:
    """The path is validated before the database is asked."""
    response = await review(client, alice, "not-a-uuid")

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


async def history(client, account, card_id: str, query: str = ""):
    """Send a request that reads the reviews of a card."""
    return await client.get(f"/cards/{card_id}/reviews{query}", headers=account.headers)


async def test_history_shows_the_state_before_and_after_a_review(client, alice) -> None:
    """A new card goes from the interval 0 to 1, and the due date of the card is the new one."""
    card_id = await make_card(client, alice)
    reviewed = await review(client, alice, card_id)

    response = await history(client, alice, card_id)

    assert response.status_code == status.HTTP_200_OK
    body = response.json()
    assert (body["total"], body["page"], body["total_pages"]) == (1, 1, 1)
    [item] = body["items"]
    assert item["grade"] == "good"
    assert (item["interval_days_before"], item["interval_days_after"]) == (0, 1)
    assert (item["repetitions_before"], item["repetitions_after"]) == (0, 1)
    assert (item["ease_factor_before"], item["ease_factor_after"]) == (2.5, 2.5)
    assert item["due_after"] == reviewed.json()["due"]
    assert "card_id" not in item


async def test_history_of_a_new_card_is_an_empty_page(client, alice) -> None:
    """No review is not an error."""
    card_id = await make_card(client, alice)

    response = await history(client, alice, card_id)

    assert response.status_code == status.HTTP_200_OK
    assert (response.json()["items"], response.json()["total"]) == ([], 0)


async def test_history_of_a_foreign_or_unknown_card_is_the_same_404(client, alice, bob) -> None:
    """The answer does not tell whether the id exists."""
    card_id = await make_card(client, alice)
    await review(client, alice, card_id)

    foreign = await history(client, bob, card_id)
    unknown = await history(client, alice, str(uuid.uuid4()))

    assert foreign.status_code == unknown.status_code == status.HTTP_404_NOT_FOUND
    assert foreign.json() == unknown.json() == CARD_NOT_FOUND


async def test_history_needs_a_token_and_a_valid_page(client, alice) -> None:
    """Without a token the answer is 401, and a page outside the range is 422."""
    card_id = await make_card(client, alice)

    anonymous = await client.get(f"/cards/{card_id}/reviews")
    bad_page = await history(client, alice, card_id, "?page=0")

    assert anonymous.status_code == status.HTTP_401_UNAUTHORIZED
    assert bad_page.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


async def explanation(client, account, card_id: str):
    """Ask why a card is due."""
    return await client.get(f"/cards/{card_id}/explanation", headers=account.headers)


async def test_explanation_of_a_new_card_has_no_review(client, alice) -> None:
    """A new card is due since its creation."""
    card_id = await make_card(client, alice)
    card = await client.get(f"/cards/{card_id}", headers=alice.headers)

    response = await explanation(client, alice, card_id)

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {"due": card.json()["due"], "rule": "new", "last_review": None}


async def test_explanation_after_a_review_gives_the_rule_and_the_review(client, alice) -> None:
    """The review is the same as the one of the history."""
    card_id = await make_card(client, alice)
    reviewed = await review(client, alice, card_id)

    response = await explanation(client, alice, card_id)

    [item] = (await history(client, alice, card_id)).json()["items"]
    assert response.json() == {
        "due": reviewed.json()["due"],
        "rule": "first_pass",
        "last_review": item,
    }


async def test_explanation_is_only_for_the_owner(client, alice, bob) -> None:
    """A foreign and an unknown card give the same 404, and no token gives 401."""
    card_id = await make_card(client, alice)

    foreign = await explanation(client, bob, card_id)
    unknown = await explanation(client, alice, str(uuid.uuid4()))
    anonymous = await client.get(f"/cards/{card_id}/explanation")

    assert foreign.status_code == unknown.status_code == status.HTTP_404_NOT_FOUND
    assert foreign.json() == unknown.json() == CARD_NOT_FOUND
    assert anonymous.status_code == status.HTTP_401_UNAUTHORIZED
