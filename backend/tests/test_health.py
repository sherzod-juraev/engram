from __future__ import annotations

import tomllib
from pathlib import Path

from fastapi import status
from fastapi.testclient import TestClient

from engram.main import app

client = TestClient(app)

_PYPROJECT = tomllib.loads(
    (Path(__file__).parents[1] / "pyproject.toml").read_text(encoding="utf-8")
)["project"]


def test_health_returns_ok() -> None:
    response = client.get("/health")

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {"status": "ok"}


def test_openapi_info_matches_pyproject() -> None:
    response = client.get("/openapi.json")

    info = response.json()["info"]
    assert info["title"] == _PYPROJECT["name"]
    assert info["version"] == _PYPROJECT["version"]
    assert info["description"] == _PYPROJECT["description"]
