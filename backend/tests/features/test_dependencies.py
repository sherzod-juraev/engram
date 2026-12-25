"""Check which features import which, so that the dependencies stay in one direction.

A feature imports ``engram.core`` and, when it needs another feature, only the feature that it
depends on. ``cards`` needs ``decks``, because a card belongs to a deck and the owner of a deck is
the owner of its cards. The reverse import would make the two features depend on each other: the
import fails with a partially initialized module, and neither feature can be understood or tested
alone. Python reports only the first sign of such a cycle, so these tests fail earlier and name
the import.

``ALLOWED`` lists every dependency on purpose. A new dependency is a decision, and it is made by
changing this list and the architecture document, never by an import that nobody notices.
"""

from __future__ import annotations

import ast
from pathlib import Path

import pytest

import engram.features

FEATURES_DIR = Path(engram.features.__file__).parent
ROOT = ["engram", "features"]

# The features that each feature may import. A feature that is not listed imports no other one.
ALLOWED: dict[str, set[str]] = {
    "admin": {"cards", "decks", "reviews", "users"},
    "cards": {"decks", "users"},
    "decks": {"users"},
    "reviews": {"cards", "users"},
    "settings": {"users"},
    "summary": {"cards", "decks", "users"},
    "users": {"legal"},
}


def feature_names() -> list[str]:
    """List the feature packages, not the collecting modules ``api.py`` and ``models.py``."""
    return sorted(path.name for path in FEATURES_DIR.iterdir() if (path / "__init__.py").is_file())


def imported_names(source: str, package: str) -> set[str]:
    """Find the names directly under ``engram.features`` that a source file imports.

    The result holds the first name after ``engram.features``, for example ``decks`` for
    ``from engram.features.decks.models import Deck``. Three forms are found: an absolute import,
    ``from engram.features import decks`` and a relative import such as ``from ..decks import x``,
    so the check cannot be passed by changing the way of writing an import.

    Parameters
    ----------
    source : str
        The text of a Python file.
    package : str
        The package that contains the file, for example ``engram.features.cards``. It resolves a
        relative import.

    Returns
    -------
    set[str]
        The names of the features and the collecting modules that the file imports.
    """
    found: set[str] = set()
    for node in ast.walk(ast.parse(source)):
        if isinstance(node, ast.Import):
            candidates = [alias.name for alias in node.names]
        elif isinstance(node, ast.ImportFrom):
            if node.level:
                base = package.split(".")
                base = base[: len(base) - (node.level - 1)]
                module = ".".join([*base, node.module] if node.module else base)
            else:
                module = node.module or ""
            candidates = [module, *(f"{module}.{alias.name}" for alias in node.names)]
        else:
            continue
        for candidate in candidates:
            parts = candidate.split(".")
            if parts[:2] == ROOT and len(parts) > 2:
                found.add(parts[2])
    return found


def imports_of(feature: str) -> set[str]:
    """Find the other features that the files of a feature import."""
    found: set[str] = set()
    for path in (FEATURES_DIR / feature).glob("*.py"):
        found |= imported_names(path.read_text(encoding="utf-8"), f"engram.features.{feature}")
    return found - {feature}


def find_cycle(graph: dict[str, set[str]]) -> list[str] | None:
    """Find a cycle in a graph of dependencies.

    Parameters
    ----------
    graph : dict[str, set[str]]
        Each node and the nodes that it depends on.

    Returns
    -------
    list[str] | None
        The nodes of one cycle, ending with the node where it started, or ``None`` if there is no
        cycle.
    """
    visited: set[str] = set()

    def visit(node: str, path: list[str]) -> list[str] | None:
        if node in path:
            return [*path[path.index(node) :], node]
        if node in visited:
            return None
        visited.add(node)
        for neighbour in sorted(graph.get(node, set())):
            cycle = visit(neighbour, [*path, node])
            if cycle:
                return cycle
        return None

    for start in sorted(graph):
        cycle = visit(start, [])
        if cycle:
            return cycle
    return None


def test_the_features_are_found() -> None:
    """The search works, and the list names only features that exist."""
    names = feature_names()

    assert {"cards", "decks", "users"} <= set(names)
    for feature, dependencies in ALLOWED.items():
        assert {feature, *dependencies} <= set(names)


@pytest.mark.parametrize("feature", feature_names())
def test_a_feature_imports_only_the_features_that_it_may(feature: str) -> None:
    """An import of another feature, or of a collecting module, must be in ``ALLOWED``."""
    forbidden = imports_of(feature) - ALLOWED.get(feature, set())

    assert not forbidden, f"{feature} imports {sorted(forbidden)}, which ALLOWED does not list"


@pytest.mark.parametrize(
    ("feature", "dependency"), sorted((f, d) for f, ds in ALLOWED.items() for d in ds)
)
def test_every_allowed_dependency_is_used(feature: str, dependency: str) -> None:
    """An entry that nothing uses is removed, so the list never allows more than it needs."""
    assert dependency in imports_of(feature)


def test_the_allowed_dependencies_have_no_cycle() -> None:
    """Two features never depend on each other, directly or through a third one."""
    assert find_cycle(ALLOWED) is None


def test_a_cycle_is_found() -> None:
    """The search itself works: it finds a direct cycle and a cycle through a third node."""
    assert find_cycle({"a": {"b"}, "b": {"a"}}) == ["a", "b", "a"]
    assert find_cycle({"a": {"b"}, "b": {"c"}, "c": {"a"}}) == ["a", "b", "c", "a"]
    assert find_cycle({"a": {"b"}, "b": {"c"}, "c": set()}) is None


@pytest.mark.parametrize(
    ("source", "expected"),
    [
        ("from engram.features.decks.models import Deck", {"decks"}),
        ("import engram.features.decks.service", {"decks"}),
        ("from engram.features import decks", {"decks"}),
        ("from engram.features.api import api_router", {"api"}),
        ("from ..decks import service", {"decks"}),
        ("from ..decks.models import Deck", {"decks"}),
        ("from .. import decks", {"decks"}),
        ("from .models import Card", {"cards"}),
        ("from engram.core.database import Base", set()),
        ("import engram.features", set()),
    ],
    ids=[
        "absolute from",
        "absolute import",
        "package import",
        "collecting module",
        "relative module",
        "relative submodule",
        "relative package",
        "own module is reported",
        "core",
        "package only",
    ],
)
def test_imported_names_finds_every_way_of_writing_an_import(
    source: str, expected: set[str]
) -> None:
    """The check cannot be passed by a relative import or by importing the package.

    An import inside the feature itself is reported too. ``imports_of`` removes it, because a
    feature may import itself.
    """
    assert imported_names(source, "engram.features.cards") == expected
