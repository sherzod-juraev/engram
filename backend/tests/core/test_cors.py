from __future__ import annotations

import pytest
from fastapi import status
from fastapi.testclient import TestClient

from engram.core.cors import ALLOWED_HEADERS, ALLOWED_METHODS
from engram.main import app
from tests.helpers import DATABASE_TABLE, auth_table, cors_table

ORIGIN = "http://localhost:5173"

client = TestClient(app)


def preflight(
    origin: str = ORIGIN,
    method: str = "PATCH",
    headers: str = "authorization, content-type",
):
    """Send the request that a browser sends before the real request."""
    return client.options(
        "/health",
        headers={
            "Origin": origin,
            "Access-Control-Request-Method": method,
            "Access-Control-Request-Headers": headers,
        },
    )


def test_preflight_of_the_allowed_origin_is_accepted(write_config) -> None:
    write_config()

    response = preflight()

    assert response.status_code == status.HTTP_200_OK
    assert response.headers["access-control-allow-origin"] == ORIGIN
    assert response.headers["access-control-allow-methods"] == "GET, POST, PUT, PATCH, DELETE"
    allowed_headers = response.headers["access-control-allow-headers"].lower()
    assert "authorization" in allowed_headers
    assert "content-type" in allowed_headers


@pytest.mark.parametrize("method", ["GET", "POST", "PUT", "PATCH", "DELETE"])
def test_preflight_accepts_every_method_of_the_api(write_config, method: str) -> None:
    write_config()

    assert preflight(method=method).status_code == status.HTTP_200_OK


@pytest.mark.parametrize("method", ["HEAD", "TRACE"])
def test_preflight_refuses_a_method_that_the_api_does_not_use(write_config, method: str) -> None:
    write_config()

    response = preflight(method=method)

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "method" in response.text


def test_preflight_refuses_a_header_that_the_api_does_not_use(write_config) -> None:
    write_config()

    response = preflight(headers="authorization, x-custom")

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "headers" in response.text


def test_credentials_are_not_allowed(write_config) -> None:
    write_config()

    assert "access-control-allow-credentials" not in preflight().headers
    simple = client.get("/health", headers={"Origin": ORIGIN})
    assert "access-control-allow-credentials" not in simple.headers


def test_response_to_the_allowed_origin_carries_the_origin(write_config) -> None:
    write_config()

    response = client.get("/health", headers={"Origin": ORIGIN})

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {"status": "ok"}
    assert response.headers["access-control-allow-origin"] == ORIGIN
    assert "origin" in response.headers["vary"].lower()


def test_error_response_to_the_allowed_origin_carries_the_origin(write_config) -> None:
    write_config()

    response = client.get("/users/me", headers={"Origin": ORIGIN})

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert response.headers["access-control-allow-origin"] == ORIGIN


@pytest.mark.parametrize(
    "origin",
    [
        "http://localhost:5174",
        "https://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:5173.evil.com",
        "http://evil.com",
        "http://localhost:5173/",
        "null",
    ],
)
def test_response_to_another_origin_has_no_cors_header(write_config, origin: str) -> None:
    write_config()

    response = client.get("/health", headers={"Origin": origin})

    assert response.status_code == status.HTTP_200_OK
    assert "access-control-allow-origin" not in response.headers


def test_preflight_of_another_origin_is_refused(write_config) -> None:
    write_config()

    response = preflight(origin="http://evil.com")

    assert response.status_code == status.HTTP_400_BAD_REQUEST
    assert "access-control-allow-origin" not in response.headers
    assert "origin" in response.text


def test_request_without_the_origin_header_has_no_cors_header(write_config) -> None:
    write_config()

    response = client.get("/health")

    assert response.status_code == status.HTTP_200_OK
    assert "access-control-allow-origin" not in response.headers


def test_every_listed_origin_is_allowed(write_config) -> None:
    write_config(
        DATABASE_TABLE
        + auth_table()
        + cors_table(("http://localhost:5173", "https://app.engram.com"))
    )

    for origin in ("http://localhost:5173", "https://app.engram.com"):
        response = client.get("/health", headers={"Origin": origin})
        assert response.headers["access-control-allow-origin"] == origin


def test_empty_list_allows_no_origin(write_config) -> None:
    write_config(DATABASE_TABLE + auth_table() + cors_table(()))

    response = client.get("/health", headers={"Origin": ORIGIN})

    assert response.status_code == status.HTTP_200_OK
    assert "access-control-allow-origin" not in response.headers
    assert preflight().status_code == status.HTTP_400_BAD_REQUEST


def test_configuration_is_not_read_without_an_origin_header(
    tmp_path, monkeypatch: pytest.MonkeyPatch
) -> None:
    monkeypatch.setenv("ENGRAM_CONFIG", str(tmp_path / "missing.toml"))

    assert client.get("/health").status_code == status.HTTP_200_OK


def test_every_method_of_the_application_is_allowed() -> None:
    """A new endpoint with a method that is not listed would fail only in the browser."""
    # Only the endpoints of the API are checked. OPTIONS is answered by the middleware, so it is not
    # listed, and HEAD is safelisted by the browser.
    used: set[str] = set()
    # The routes of an included router are not listed in `app.routes`, but the OpenAPI schema
    # holds every endpoint.
    for operations in app.openapi()["paths"].values():
        used |= {method.upper() for method in operations}
    used -= {"HEAD", "OPTIONS"}

    assert "PUT" in used
    assert used <= set(ALLOWED_METHODS)


def test_allowed_headers_and_methods_are_exactly_what_the_api_needs() -> None:
    assert ALLOWED_METHODS == ("GET", "POST", "PUT", "PATCH", "DELETE")
    assert ALLOWED_HEADERS == ("Authorization", "Content-Type")
