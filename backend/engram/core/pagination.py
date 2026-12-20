"""Split a long list into pages.

A list endpoint returns one page at a time. The client asks for a page with two query parameters,
``page`` (counted from 1) and ``page_size``, and the answer is a ``Page``: the items of that page
and the numbers that a page control or an infinite scroll needs. The module has no feature
inside, so every feature can use it.

The database receives two numbers from ``PageParams``. ``limit`` is how many rows to take, and
``offset`` is how many rows to skip first, which is the rows of all the earlier pages.
"""

from __future__ import annotations

from dataclasses import dataclass
from typing import Annotated

from fastapi import Query
from pydantic import BaseModel

DEFAULT_PAGE_SIZE = 20

# A card can hold 2000 characters on each side, so the answer of one request must stay small.
MAX_PAGE_SIZE = 50


@dataclass(frozen=True)
class PageParams:
    """The page that a client asks for.

    Attributes
    ----------
    page : int
        The number of the page, counted from 1.
    page_size : int
        The number of items on a full page.
    """

    page: int
    page_size: int

    @property
    def limit(self) -> int:
        """int: The number of rows to take, which is the size of a page."""
        return self.page_size

    @property
    def offset(self) -> int:
        """int: The number of rows to skip, which are the rows of all the earlier pages."""
        return (self.page - 1) * self.page_size


def get_page_params(
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=MAX_PAGE_SIZE)] = DEFAULT_PAGE_SIZE,
) -> PageParams:
    """Read the page that the client asks for from the query string.

    A value outside the range is refused by FastAPI with the status 422, before the endpoint runs.

    Parameters
    ----------
    page : int
        The number of the page, at least 1. The default is the first page.
    page_size : int
        The number of items on a full page, from 1 to ``MAX_PAGE_SIZE``. The default is
        ``DEFAULT_PAGE_SIZE``.

    Returns
    -------
    PageParams
        The page and its size.
    """
    return PageParams(page=page, page_size=page_size)


class Page[T](BaseModel):
    """One page of a list, with the numbers that describe the whole list.

    A page after the last one is not an error: its ``items`` is empty, and ``next_page`` is
    ``None``. The client reads ``total_pages`` and goes back.

    Attributes
    ----------
    items : list[T]
        The items of this page. The list is empty after the last page.
    total : int
        The number of all the items of the list, over all the pages.
    page : int
        The page that the server used.
    page_size : int
        The page size that the server used.
    total_pages : int
        The number of pages, which is 0 when the list is empty.
    next_page : int | None
        The number of the next page, or ``None`` on the last page.
    previous_page : int | None
        The number of the previous page, or ``None`` on the first page.
    """

    items: list[T]
    total: int
    page: int
    page_size: int
    total_pages: int
    next_page: int | None
    previous_page: int | None

    @classmethod
    def create(cls, items: list[T], total: int, params: PageParams) -> Page[T]:
        """Build a page from its items and the size of the whole list.

        Parameters
        ----------
        items : list[T]
            The items of the requested page.
        total : int
            The number of all the items of the list, over all the pages.
        params : PageParams
            The page that was requested.

        Returns
        -------
        Page[T]
            The page, with the number of pages and the neighbouring pages worked out.
        """
        # Rounding up: 40 items on pages of 20 are 2 pages, and 41 items are 3 pages.
        total_pages = (total + params.page_size - 1) // params.page_size
        return cls(
            items=items,
            total=total,
            page=params.page,
            page_size=params.page_size,
            total_pages=total_pages,
            next_page=params.page + 1 if params.page < total_pages else None,
            previous_page=params.page - 1 if params.page > 1 else None,
        )
