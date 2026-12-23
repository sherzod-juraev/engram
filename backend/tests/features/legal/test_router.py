from __future__ import annotations

from fastapi import status
from fastapi.testclient import TestClient

from engram.features.legal.service import current_version
from engram.main import app

client = TestClient(app)


def test_a_visitor_reads_the_documents_without_a_token() -> None:
    response = client.get("/legal")

    assert response.status_code == status.HTTP_200_OK
    body = response.json()
    assert body["version"] == current_version()
    assert body["terms"]["sections"]
    assert body["privacy"]["sections"]
