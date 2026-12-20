from __future__ import annotations

from typing import Annotated

import pytest
from fastapi import Depends, FastAPI, status
from fastapi.testclient import TestClient
from pydantic import BaseModel

from engram.core.pagination import (
    DEFAULT_PAGE_SIZE,
    MAX_PAGE_SIZE,
    Page,
    PageParams,
    get_page_params,
)

TOTAL = 42


class Item(BaseModel):
    number: int


app = FastAPI()


@app.get("/items", response_model=Page[Item])
def read_items(params: Annotated[PageParams, Depends(get_page_params)]) -> Page[Item]:
    """Serve a fake list of 42 items, cut with the offset and the limit of the parameters."""
    everything = [Item(number=number) for number in range(TOTAL)]
    page = everything[params.offset : params.offset + params.limit]
    return Page[Item].create(page, TOTAL, params)


client = TestClient(app)


@pytest.mark.parametrize(
    ("page", "page_size", "offset"),
    [(1, 20, 0), (2, 20, 20), (3, 20, 40), (4, 5, 15), (1, 50, 0)],
)
def test_offset_skips_the_earlier_pages(page: int, page_size: int, offset: int) -> None:
    assert PageParams(page=page, page_size=page_size).offset == offset


def test_limit_is_the_page_size() -> None:
    assert PageParams(page=3, page_size=20).limit == 20


@pytest.mark.parametrize(
    ("total", "page", "total_pages", "next_page", "previous_page"),
    [
        (0, 1, 0, None, None),  # an empty list has no page, and the first one is not an error
        (1, 1, 1, None, None),
        (42, 1, 3, 2, None),
        (42, 2, 3, 3, 1),
        (42, 3, 3, None, 2),  # the last page
        (40, 2, 2, None, 1),  # a full last page: 40 items on pages of 20 are 2 pages, not 3
        (41, 2, 3, 3, 1),  # one item more makes a third page
        (42, 9, 3, None, 8),  # a page after the last one
        (0, 2, 0, None, 1),
    ],
)
def test_page_works_out_the_numbers(
    total: int,
    page: int,
    total_pages: int,
    next_page: int | None,
    previous_page: int | None,
) -> None:
    result = Page[Item].create([], total, PageParams(page=page, page_size=20))

    assert result.total == total
    assert result.page == page
    assert result.page_size == 20
    assert result.total_pages == total_pages
    assert result.next_page == next_page
    assert result.previous_page == previous_page


def test_page_has_exactly_the_fields_of_the_contract() -> None:
    body = client.get("/items").json()

    assert set(body) == {
        "items",
        "total",
        "page",
        "page_size",
        "total_pages",
        "next_page",
        "previous_page",
    }


def test_defaults_are_the_first_page_of_twenty() -> None:
    body = client.get("/items").json()

    assert DEFAULT_PAGE_SIZE == 20
    assert body["page"] == 1
    assert body["page_size"] == DEFAULT_PAGE_SIZE
    assert [item["number"] for item in body["items"]] == list(range(20))


def test_a_middle_page_takes_the_rows_after_the_earlier_pages() -> None:
    response = client.get("/items", params={"page": 2, "page_size": 20})

    body = response.json()
    assert response.status_code == status.HTTP_200_OK
    assert [item["number"] for item in body["items"]] == list(range(20, 40))
    assert body["next_page"] == 3
    assert body["previous_page"] == 1


def test_the_answer_repeats_the_page_and_the_size_that_the_server_used() -> None:
    body = client.get("/items", params={"page": 4, "page_size": 5}).json()

    assert body["page"] == 4
    assert body["page_size"] == 5
    assert body["total_pages"] == 9
    assert [item["number"] for item in body["items"]] == [15, 16, 17, 18, 19]


def test_the_last_page_is_shorter() -> None:
    body = client.get("/items", params={"page": 3, "page_size": 20}).json()

    assert [item["number"] for item in body["items"]] == [40, 41]
    assert body["next_page"] is None
    assert body["total"] == TOTAL


def test_a_page_after_the_last_one_is_empty_and_not_an_error() -> None:
    response = client.get("/items", params={"page": 9, "page_size": 20})

    body = response.json()
    assert response.status_code == status.HTTP_200_OK
    assert body["items"] == []
    assert body["next_page"] is None
    assert body["total_pages"] == 3


def test_walking_all_the_pages_gives_every_item_once() -> None:
    seen: list[int] = []
    page: int | None = 1
    while page is not None:
        body = client.get("/items", params={"page": page, "page_size": 5}).json()
        seen.extend(item["number"] for item in body["items"])
        page = body["next_page"]

    assert seen == list(range(TOTAL))


def test_the_largest_page_size_is_accepted() -> None:
    response = client.get("/items", params={"page_size": MAX_PAGE_SIZE})

    assert MAX_PAGE_SIZE == 50
    assert response.status_code == status.HTTP_200_OK
    assert len(response.json()["items"]) == TOTAL


@pytest.mark.parametrize(
    "params",
    [
        {"page": 0},
        {"page": -1},
        {"page": "first"},
        {"page_size": 0},
        {"page_size": MAX_PAGE_SIZE + 1},
        {"page_size": "many"},
    ],
)
def test_a_value_outside_the_range_is_answered_with_422(params: dict[str, str | int]) -> None:
    response = client.get("/items", params=params)

    assert response.status_code == status.HTTP_422_UNPROCESSABLE_CONTENT


def test_the_smallest_values_are_accepted() -> None:
    response = client.get("/items", params={"page": 1, "page_size": 1})

    assert response.status_code == status.HTTP_200_OK
    assert [item["number"] for item in response.json()["items"]] == [0]
