"""Check that every feature is registered in the aggregators.

A feature that is missing in ``features/models.py`` is invisible to ``alembic revision
--autogenerate``. A feature that is missing in ``features/api.py`` has no endpoints. Both
mistakes are silent, so these tests fail instead.
"""

from __future__ import annotations

from importlib import import_module
from pathlib import Path

import pytest

import engram.features
from engram.features import api, models
from engram.main import app

FEATURES_DIR = Path(engram.features.__file__).parent


def feature_names(module_file: str) -> list[str]:
    """List the features whose package contains the given file, for example ``models.py``."""
    return sorted(path.name for path in FEATURES_DIR.iterdir() if (path / module_file).is_file())


def test_the_features_are_found() -> None:
    """The search itself works, so an empty parametrization cannot hide a problem."""
    assert "users" in feature_names("models.py")
    assert "users" in feature_names("router.py")


@pytest.mark.parametrize("name", feature_names("models.py"))
def test_model_module_is_imported_in_the_aggregator(name: str) -> None:
    """The aggregator has the attribute ``<feature>_models``, and it is the model module."""
    imported = getattr(models, f"{name}_models", None)

    assert imported is import_module(f"engram.features.{name}.models")


@pytest.mark.parametrize("name", feature_names("router.py"))
def test_router_is_included_in_the_application(name: str) -> None:
    """The aggregator imports the router as ``<feature>_router``, and its paths are served."""
    router = getattr(api, f"{name}_router", None)
    assert router is import_module(f"engram.features.{name}.router").router

    served_paths = set(app.openapi()["paths"])
    assert {route.path for route in router.routes} <= served_paths
