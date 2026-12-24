from __future__ import annotations

import logging
import re
from typing import TYPE_CHECKING

import pytest
from fastapi import FastAPI, status
from fastapi.responses import StreamingResponse
from fastapi.testclient import TestClient

from engram.core.request_logging import (
    REQUEST_ID_HEADER,
    RequestLoggingMiddleware,
    configure_logging,
)
from engram.main import app as engram_app

if TYPE_CHECKING:
    from collections.abc import AsyncIterator

LINE = re.compile(r"^([0-9a-f]{8}) (\S+) (\S+) (\d{3}) \d+\.\dms$")

app = FastAPI()
app.add_middleware(RequestLoggingMiddleware)


@app.post("/echo")
async def echo() -> dict[str, str]:
    return {}


@app.get("/fail")
async def fail() -> None:
    raise RuntimeError("secret@example.com")


@app.get("/fail-late")
async def fail_late() -> StreamingResponse:
    async def body() -> AsyncIterator[bytes]:
        yield b"part"
        raise RuntimeError("late")

    return StreamingResponse(body())


client = TestClient(app)


def access_lines(caplog: pytest.LogCaptureFixture) -> list[re.Match[str]]:
    """Return the access lines of the captured log."""
    matches = (LINE.match(record.getMessage()) for record in caplog.records)
    return [match for match in matches if match]


@pytest.fixture(autouse=True)
def capture_info(caplog: pytest.LogCaptureFixture) -> None:
    """Capture the lines of the level INFO."""
    caplog.set_level(logging.INFO, logger="engram")


def test_a_request_produces_one_line_with_the_id_of_the_response(caplog) -> None:
    response = client.post("/echo")

    [line] = access_lines(caplog)
    assert line.group(1) == response.headers[REQUEST_ID_HEADER]
    assert line.group(2, 3, 4) == ("POST", "/echo", "200")


def test_every_request_gets_its_own_id_and_the_client_cannot_choose_it() -> None:
    first = client.post("/echo", headers={REQUEST_ID_HEADER: "chosen"})
    second = client.post("/echo")

    assert first.headers[REQUEST_ID_HEADER] != "chosen"
    assert first.headers[REQUEST_ID_HEADER] != second.headers[REQUEST_ID_HEADER]


def test_query_headers_and_body_are_not_logged(caplog) -> None:
    client.post(
        "/echo?email=a@example.com",
        headers={"Authorization": "Bearer token-value"},
        json={"password": "password-value"},
    )

    for secret in ("a@example.com", "token-value", "password-value"):
        assert secret not in caplog.text


def test_an_encoded_line_break_stays_in_one_line(caplog) -> None:
    client.get("/missing%0Aforged")

    [line] = access_lines(caplog)
    assert line.group(3, 4) == ("/missing%0Aforged", "404")


def test_an_unhandled_error_is_logged_without_its_message(caplog) -> None:
    response = client.get("/fail")

    assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
    assert response.text == "Internal Server Error"
    request_id = response.headers[REQUEST_ID_HEADER]
    [line] = access_lines(caplog)
    assert line.group(1, 4) == (request_id, "500")
    [error] = [record for record in caplog.records if record.levelno == logging.ERROR]
    assert error.getMessage().startswith(f"{request_id} unhandled RuntimeError")
    assert "test_request_logging.py" in error.getMessage()
    # The source line of the `raise` is part of the traceback, the message of the error is not.
    assert "RuntimeError: secret" not in caplog.text


def test_an_error_after_the_start_of_the_response_is_raised_and_logged(caplog) -> None:
    with pytest.raises(RuntimeError, match="late"):
        client.get("/fail-late")

    [line] = access_lines(caplog)
    assert line.group(4) == "200"


def test_the_application_logs_its_requests(caplog) -> None:
    response = TestClient(engram_app).get("/health")

    [line] = access_lines(caplog)
    assert line.group(1) == response.headers[REQUEST_ID_HEADER]


def test_configure_logging_adds_one_handler_and_silences_the_server() -> None:
    configure_logging()
    configure_logging()

    names = [handler.get_name() for handler in logging.getLogger("engram").handlers]
    assert names.count("engram") == 1
    assert logging.getLogger("uvicorn.access").disabled
