"""Write one log line for each request.

A line holds a random request id, the method, the path, the status code and the duration. The
query string, the headers, the body and the address of the client are never logged, so a
password, a token or an email cannot reach the log through them.

The same id is returned in the ``X-Request-ID`` header, so a response can be matched with its
line. An error that no endpoint handles is logged with the same id and answered with 500.
"""

from __future__ import annotations

import logging
import sys
import time
import traceback
import uuid
from typing import TYPE_CHECKING
from urllib.parse import quote

from starlette.datastructures import MutableHeaders

if TYPE_CHECKING:
    from starlette.types import ASGIApp, Message, Receive, Scope, Send

REQUEST_ID_HEADER = "X-Request-ID"

_LOG_FORMAT = "%(asctime)s %(levelname)s %(name)s %(message)s"
_HANDLER_NAME = "engram"

_logger = logging.getLogger("engram.request")


def configure_logging() -> None:
    """Send the log lines of engram to the standard output.

    The access log of Uvicorn is turned off. It would repeat every line, and it includes the query
    string. A second call changes nothing.
    """
    logger = logging.getLogger("engram")
    logger.setLevel(logging.INFO)
    if not any(handler.get_name() == _HANDLER_NAME for handler in logger.handlers):
        handler = logging.StreamHandler(sys.stdout)
        handler.set_name(_HANDLER_NAME)
        handler.setFormatter(logging.Formatter(_LOG_FORMAT))
        logger.addHandler(handler)
    logging.getLogger("uvicorn.access").disabled = True


class RequestLoggingMiddleware:
    """Log every HTTP request of the application.

    The class is a plain ASGI middleware. It sees each message of the response, so it knows the
    status code that was sent and can add a header to it.

    Parameters
    ----------
    app : ASGIApp
        The application that handles the request.
    """

    def __init__(self, app: ASGIApp) -> None:
        """Keep the application that the middleware wraps.

        Parameters
        ----------
        app : ASGIApp
            The application that handles the request.
        """
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        """Handle one request and log it.

        An unhandled error is answered here with 500 and is not raised again. The server would
        log it with its message, and the message of a database error can contain the values of a
        query, such as an email or a password hash. Only the type of the error and the places in
        the code are logged. An error after the response has started is raised, because the
        status code cannot be changed any more.

        Parameters
        ----------
        scope : Scope
            The description of the connection. Only HTTP requests are logged.
        receive : Receive
            Reads the messages of the client.
        send : Send
            Writes the messages of the response.
        """
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        request_id = uuid.uuid4().hex[:8]
        status_code = 500
        started = False
        start_time = time.perf_counter()

        async def send_with_id(message: Message) -> None:
            """Remember the status code, add the request id and pass the message on."""
            nonlocal status_code, started
            if message["type"] == "http.response.start":
                status_code = message["status"]
                started = True
                MutableHeaders(scope=message)[REQUEST_ID_HEADER] = request_id
            await send(message)

        try:
            await self.app(scope, receive, send_with_id)
        except Exception as error:
            _logger.error(
                "%s unhandled %s\n%s",
                request_id,
                type(error).__name__,
                "".join(traceback.format_tb(error.__traceback__)).rstrip(),
            )
            if started:
                raise
            await _send_server_error(send_with_id)
        finally:
            _logger.info(
                "%s %s %s %d %.1fms",
                request_id,
                scope["method"],
                # An encoded line break in the address must not start a new line in the log.
                quote(scope["path"]),
                status_code,
                (time.perf_counter() - start_time) * 1000,
            )


async def _send_server_error(send: Send) -> None:
    """Answer with 500 and a short text that tells nothing about the error."""
    body = b"Internal Server Error"
    await send(
        {
            "type": "http.response.start",
            "status": 500,
            "headers": [
                (b"content-type", b"text/plain; charset=utf-8"),
                (b"content-length", str(len(body)).encode()),
            ],
        }
    )
    await send({"type": "http.response.body", "body": body})
