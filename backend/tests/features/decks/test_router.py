"""Test the endpoints of the decks feature through HTTP, against a real database.

Most tests use two users, ``alice`` and ``bob``, to show that a user reaches only the decks that
the user owns.
"""

from __future__ import annotations

import uuid

import pytest
from fastapi import status
from sqlalchemy import delete
from sqlalchemy.exc import IntegrityError

from engram.features.users.models import User

pytestmark = pytest.mark.anyio

TITLE_TAKEN = "A deck with this title already exists"
NOT_FOUND = {"detail": "The deck was not found"}


async def create(client, account, title: str = "English", **fields):
    """Send a request that creates a deck."""
    return await client.post("/decks", json={"title": title, **fields}, headers=account.headers)


async def test_create_gives_the_deck_with_a_clean_title_and_an_empty_description(
    client, alice
) -> None:
    """The answer is 201 with the public fields. The whitespace around the title is removed."""
    response = await create(client, alice, "  English  ")

    assert response.status_code == status.HTTP_201_CREATED
    body = response.json()
    assert set(body) == {"id", "title", "description", "created_at"}
    assert (body["title"], body["description"]) == ("English", "")


async def test_create_refuses_a_second_title_of_the_same_user(client, alice) -> None:
    """The answer is 409, and the user still has one deck."""
    await create(client, alice)

    response = await create(client, alice)

    assert response.status_code == status.HTTP_409_CONFLICT
    assert response.json() == {"detail": TITLE_TAKEN}
    assert len((await client.get("/decks", headers=alice.headers)).json()) == 1


async def test_create_allows_the_same_title_for_two_users(client, alice, bob) -> None:
    """The title is unique for one user only."""
    await create(client, alice)

    response = await create(client, bob)

    assert response.status_code == status.HTTP_201_CREATED


@pytest.mark.parametrize(
    "body",
    [
        {"title": "   "},
        {"title": ""},
        {"title": "t" * 101},
        {"title": "ok", "description": "d" * 1001},
        {"description": "no title"},
        {"title": "ok", "owner_id": str(uuid.uuid4())},
        {"title": "ok", "unknown": 1},
    ],
    ids=[
        "spaces only",
        "empty title",
        "long title",
        "long description",
        "missing title",
        "owner id in the body",
        "unknown field",
    ],
)
async def test_create_refuses_invalid_input(client, alice, body: dict[str, object]) -> None:
    """The answer is 422, also for a field that the schema does not declare."""
    response = await client.post("/decks", json=body, headers=alice.headers)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


async def test_the_owner_comes_from_the_token_and_not_from_the_body(client, alice, bob) -> None:
    """A client cannot create a deck for another user, because ``owner_id`` is refused."""
    response = await client.post(
        "/decks", json={"title": "Gift", "owner_id": bob.id}, headers=alice.headers
    )

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT
    assert (await client.get("/decks", headers=bob.headers)).json() == []


async def test_list_gives_only_the_decks_of_the_user(client, alice, bob) -> None:
    """Each user sees only their own decks, and a new user sees an empty list."""
    await create(client, alice, "A1")
    await create(client, alice, "A2")
    await create(client, bob, "B1")

    alice_titles = {d["title"] for d in (await client.get("/decks", headers=alice.headers)).json()}
    bob_titles = {d["title"] for d in (await client.get("/decks", headers=bob.headers)).json()}

    assert alice_titles == {"A1", "A2"}
    assert bob_titles == {"B1"}


async def test_read_gives_the_deck_to_its_owner(client, alice) -> None:
    """The owner opens a deck by its id."""
    created = (await create(client, alice, description="Words")).json()

    response = await client.get(f"/decks/{created['id']}", headers=alice.headers)

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == created


async def test_another_user_gets_the_same_404_as_for_an_unknown_deck(client, alice, bob) -> None:
    """A deck of another user is not revealed: the answer cannot be told from a missing deck."""
    deck_id = (await create(client, alice)).json()["id"]

    foreign = await client.get(f"/decks/{deck_id}", headers=bob.headers)
    unknown = await client.get(f"/decks/{uuid.uuid4()}", headers=bob.headers)

    assert foreign.status_code == unknown.status_code == status.HTTP_404_NOT_FOUND
    assert foreign.json() == unknown.json() == NOT_FOUND


async def test_another_user_cannot_change_or_delete_the_deck(client, alice, bob) -> None:
    """The answers are 404, and the deck of the owner stays as it was."""
    deck = (await create(client, alice, description="Words")).json()
    url = f"/decks/{deck['id']}"

    patched = await client.patch(url, json={"title": "Stolen"}, headers=bob.headers)
    deleted = await client.delete(url, headers=bob.headers)

    assert patched.status_code == deleted.status_code == status.HTTP_404_NOT_FOUND
    assert (await client.get(url, headers=alice.headers)).json() == deck


async def test_patch_changes_only_the_sent_fields(client, alice) -> None:
    """A missing field and a ``null`` field stay as they are."""
    deck_id = (await create(client, alice, description="Words")).json()["id"]
    url = f"/decks/{deck_id}"

    description_only = await client.patch(
        url, json={"description": "Phrases"}, headers=alice.headers
    )
    null_title = await client.patch(url, json={"title": None}, headers=alice.headers)
    renamed = await client.patch(url, json={"title": "Grammar"}, headers=alice.headers)

    assert description_only.json()["title"] == "English"
    assert description_only.json()["description"] == "Phrases"
    assert null_title.json()["title"] == "English"
    assert (renamed.json()["title"], renamed.json()["description"]) == ("Grammar", "Phrases")


async def test_patch_refuses_the_title_of_another_deck_of_the_user(client, alice) -> None:
    """The answer is 409, the deck keeps its title, and the same title is allowed for itself."""
    await create(client, alice, "French")
    deck_id = (await create(client, alice, "English")).json()["id"]
    url = f"/decks/{deck_id}"

    conflict = await client.patch(url, json={"title": "French"}, headers=alice.headers)
    same = await client.patch(url, json={"title": "English"}, headers=alice.headers)

    assert conflict.status_code == status.HTTP_409_CONFLICT
    assert conflict.json() == {"detail": TITLE_TAKEN}
    assert same.status_code == status.HTTP_200_OK


@pytest.mark.parametrize(
    "body",
    [{"title": "   "}, {"title": "t" * 101}, {"description": "d" * 1001}, {"titel": "typo"}],
    ids=["spaces only", "long title", "long description", "misspelled field"],
)
async def test_patch_refuses_invalid_input(client, alice, body: dict[str, object]) -> None:
    """The answer is 422. A misspelled field is not ignored in silence."""
    deck_id = (await create(client, alice)).json()["id"]

    response = await client.patch(f"/decks/{deck_id}", json=body, headers=alice.headers)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


async def test_delete_removes_the_deck_and_frees_the_title(client, alice) -> None:
    """The answer is 204 without a body. A second delete gives 404, and the title is free again."""
    deck_id = (await create(client, alice)).json()["id"]
    url = f"/decks/{deck_id}"

    first = await client.delete(url, headers=alice.headers)
    second = await client.delete(url, headers=alice.headers)

    assert first.status_code == status.HTTP_204_NO_CONTENT
    assert first.content == b""
    assert second.status_code == status.HTTP_404_NOT_FOUND
    assert (await create(client, alice)).status_code == status.HTTP_201_CREATED


async def test_a_deck_id_that_is_not_a_uuid_is_refused(client, alice) -> None:
    """The answer is 422 and not a server error."""
    response = await client.get("/decks/not-a-uuid", headers=alice.headers)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


@pytest.mark.parametrize(
    ("method", "url", "body"),
    [
        ("POST", "/decks", {"title": "x"}),
        ("GET", "/decks", None),
        ("GET", f"/decks/{uuid.uuid4()}", None),
        ("PATCH", f"/decks/{uuid.uuid4()}", {"title": "x"}),
        ("DELETE", f"/decks/{uuid.uuid4()}", None),
    ],
    ids=["create", "list", "read", "patch", "delete"],
)
async def test_every_endpoint_refuses_a_request_without_a_token(
    client, method: str, url: str, body: dict[str, object] | None
) -> None:
    """The answer is 401 for each of the five endpoints."""
    response = await client.request(method, url, json=body)

    assert response.status_code == status.HTTP_401_UNAUTHORIZED


async def test_the_token_of_a_deleted_user_cannot_create_a_deck(client, session, alice) -> None:
    """The foreign key refuses the deck, and the error is not reported as a taken title.

    A token stays valid until it expires, and the decks feature does not look up the user. This
    test records that choice. If the lookup is added later, this test changes to expect 401.
    """
    await session.execute(delete(User).where(User.id == alice.id))

    with pytest.raises(IntegrityError, match="fk_decks_owner_id_users"):
        await create(client, alice)
