"""Test the endpoint of the summary feature through HTTP, against a real database.

The decks and the cards are made through the API, as a client does, so the test also shows that
the other endpoints change the numbers. Two users, ``alice`` and ``bob``, show that a user sees
only own decks.
"""

from __future__ import annotations

import pytest
from fastapi import status

pytestmark = pytest.mark.anyio

URL = "/summary/decks"


async def make_deck(client, account, title: str = "English") -> str:
    """Create a deck through the API and return its id."""
    response = await client.post("/decks", json={"title": title}, headers=account.headers)
    return str(response.json()["id"])


async def make_cards(client, account, deck_id: str, count: int) -> list[str]:
    """Create cards through the API and return their ids. A new card is due at once."""
    ids = []
    for number in range(count):
        response = await client.post(
            f"/decks/{deck_id}/cards",
            json={"front": f"front {number}", "back": "back"},
            headers=account.headers,
        )
        ids.append(response.json()["id"])
    return ids


async def read_summary(client, account, **params: int) -> list[dict[str, object]]:
    """Read the summaries of the decks of an account, from one page."""
    response = await client.get(URL, params=params, headers=account.headers)
    assert response.status_code == status.HTTP_200_OK
    summaries: list[dict[str, object]] = response.json()["items"]
    return summaries


async def test_a_new_deck_has_no_cards(client, alice) -> None:
    """A deck without cards is listed, with zeros and with the public fields of a deck."""
    deck_id = await make_deck(client, alice)

    (summary,) = await read_summary(client, alice)

    assert set(summary) == {"id", "title", "description", "created_at", "card_count", "due_count"}
    assert summary["id"] == deck_id
    assert (summary["title"], summary["description"]) == ("English", "")
    assert (summary["card_count"], summary["due_count"]) == (0, 0)


async def test_new_cards_are_counted_and_due_at_once(client, alice) -> None:
    """The scheduler makes a new card due now, so each new card counts twice."""
    deck_id = await make_deck(client, alice)
    await make_cards(client, alice, deck_id, 3)

    (summary,) = await read_summary(client, alice)

    assert (summary["card_count"], summary["due_count"]) == (3, 3)


async def test_a_reviewed_card_is_counted_but_no_longer_due(client, alice) -> None:
    """A review moves the due date to the future, so the card leaves ``due_count`` only."""
    deck_id = await make_deck(client, alice)
    card_ids = await make_cards(client, alice, deck_id, 3)

    await client.post(
        f"/cards/{card_ids[0]}/reviews", json={"grade": "good"}, headers=alice.headers
    )

    (summary,) = await read_summary(client, alice)
    assert (summary["card_count"], summary["due_count"]) == (3, 2)


async def test_a_deleted_card_is_no_longer_counted(client, alice) -> None:
    """The numbers follow the data: they are never stored, so they cannot become stale."""
    deck_id = await make_deck(client, alice)
    card_ids = await make_cards(client, alice, deck_id, 2)

    await client.delete(f"/cards/{card_ids[0]}", headers=alice.headers)

    (summary,) = await read_summary(client, alice)
    assert (summary["card_count"], summary["due_count"]) == (1, 1)


async def test_the_decks_are_listed_as_in_the_list_of_the_decks(client, alice) -> None:
    """The same decks in the same order as ``GET /decks``, the newest first."""
    for title in ("one", "two", "three"):
        await make_deck(client, alice, title)

    decks = (await client.get("/decks", headers=alice.headers)).json()["items"]
    summaries = await read_summary(client, alice)

    assert [s["id"] for s in summaries] == [d["id"] for d in decks]
    assert len(summaries) == 3


async def test_a_page_has_the_same_decks_and_numbers_as_the_page_of_the_list_of_decks(
    client, alice
) -> None:
    """The second page of two has the same decks, the same total and the same neighbours."""
    for number in range(5):
        await make_deck(client, alice, f"deck {number}")
    params = {"page": 2, "page_size": 2}

    decks = (await client.get("/decks", params=params, headers=alice.headers)).json()
    summaries = (await client.get(URL, params=params, headers=alice.headers)).json()

    assert [s["id"] for s in summaries["items"]] == [d["id"] for d in decks["items"]]
    for key in ("total", "page", "page_size", "total_pages", "next_page", "previous_page"):
        assert summaries[key] == decks[key]
    assert summaries["total"] == 5


async def test_the_total_counts_the_decks_and_not_their_cards(client, alice) -> None:
    """Two decks with many cards are two decks."""
    for title in ("one", "two"):
        deck_id = await make_deck(client, alice, title)
        await make_cards(client, alice, deck_id, 3)

    body = (await client.get(URL, headers=alice.headers)).json()

    assert body["total"] == 2
    assert len(body["items"]) == 2


@pytest.mark.parametrize(
    "params",
    [{"page": 0}, {"page": "first"}, {"page_size": 0}, {"page_size": 51}],
)
async def test_a_page_outside_the_range_is_answered_with_422(
    client, alice, params: dict[str, str | int]
) -> None:
    """The answer is 422 for a page below 1, a page size outside 1 to 50, or a word."""
    response = await client.get(URL, params=params, headers=alice.headers)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


async def test_a_user_sees_only_own_decks_and_cards(client, alice, bob) -> None:
    """The cards of another user are neither listed nor counted."""
    alice_deck = await make_deck(client, alice)
    bob_deck = await make_deck(client, bob)
    await make_cards(client, alice, alice_deck, 1)
    await make_cards(client, bob, bob_deck, 4)

    alice_summaries = await read_summary(client, alice)
    bob_summaries = await read_summary(client, bob)

    assert [(s["id"], s["card_count"]) for s in alice_summaries] == [(alice_deck, 1)]
    assert [(s["id"], s["card_count"]) for s in bob_summaries] == [(bob_deck, 4)]


async def test_a_user_without_decks_gets_an_empty_list(client, alice) -> None:
    """No deck is not an error."""
    body = (await client.get(URL, headers=alice.headers)).json()

    assert body["items"] == []
    assert (body["total"], body["total_pages"], body["next_page"]) == (0, 0, None)


async def test_a_request_without_a_valid_token_gets_401(client) -> None:
    """The endpoint needs a bearer token."""
    without = await client.get(URL)
    invalid = await client.get(URL, headers={"Authorization": "Bearer not-a-token"})

    assert without.status_code == status.HTTP_401_UNAUTHORIZED
    assert invalid.status_code == status.HTTP_401_UNAUTHORIZED


async def test_the_client_cannot_choose_the_moment(client, alice) -> None:
    """A query parameter ``now`` is ignored: the server clock decides which cards are due."""
    deck_id = await make_deck(client, alice)
    await make_cards(client, alice, deck_id, 1)

    response = await client.get(URL, params={"now": "2000-01-01T00:00:00Z"}, headers=alice.headers)

    assert response.json()["items"][0]["due_count"] == 1


async def test_due_only_lists_the_decks_with_due_cards(client, alice) -> None:
    """The filter leaves out a deck without due cards, and the total follows it."""
    due = await make_deck(client, alice, "due")
    await make_deck(client, alice, "empty")
    await make_cards(client, alice, due, 1)

    filtered = (await client.get(URL, params={"due_only": True}, headers=alice.headers)).json()
    everything = (await client.get(URL, headers=alice.headers)).json()

    assert [s["id"] for s in filtered["items"]] == [due]
    assert (filtered["total"], everything["total"]) == (1, 2)


async def test_the_totals_of_the_due_cards(client, alice, bob) -> None:
    """Each user gets own numbers."""
    for title, count in (("one", 2), ("two", 1)):
        await make_cards(client, alice, await make_deck(client, alice, title), count)

    mine = await client.get("/summary/due", headers=alice.headers)
    theirs = await client.get("/summary/due", headers=bob.headers)

    assert mine.json() == {"due_count": 3, "deck_count": 2}
    assert theirs.json() == {"due_count": 0, "deck_count": 0}


async def test_the_totals_need_a_token(client) -> None:
    """The endpoint needs a bearer token."""
    response = await client.get("/summary/due")

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
