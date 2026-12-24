"""Create the FastAPI application of engram and define its lifespan and its health endpoint.

The name, the version and the description of the application are read from ``pyproject.toml``.
The CORS middleware lets the browser pages of the configured origins call the API, and the logging
middleware writes one line for each request. The lifespan creates the database engine and the
session factory when the application starts and closes the engine when it stops.
"""

from __future__ import annotations

import tomllib
from contextlib import asynccontextmanager
from pathlib import Path
from typing import TYPE_CHECKING

from fastapi import FastAPI, status

from engram.core.config import get_database_settings
from engram.core.cors import ALLOWED_HEADERS, ALLOWED_METHODS, ConfiguredOriginsCORSMiddleware
from engram.core.database import create_engine, create_sessionmaker
from engram.core.request_logging import RequestLoggingMiddleware, configure_logging
from engram.core.startup import check_startup
from engram.features.api import api_router

if TYPE_CHECKING:
    from collections.abc import AsyncIterator

# The name, the version and the description are written in pyproject.toml only. The file is read
# once, when the module is imported, so the API and pyproject.toml cannot disagree. The file must
# be copied next to the `engram` package when the application is deployed.
_PYPROJECT = tomllib.loads(
    (Path(__file__).parents[1] / "pyproject.toml").read_text(encoding="utf-8")
)["project"]


@asynccontextmanager
async def lifespan(app: FastAPI) -> AsyncIterator[None]:
    """Prepare the application at start-up and clean up when it stops.

    The configuration is validated first, so an invalid file stops the application before it
    accepts a request. The engine and the session factory are kept in ``app.state``. The engine
    is disposed in ``finally``, so its connections are closed even if the application fails.

    Parameters
    ----------
    app : FastAPI
        The application whose ``state`` receives the engine and the session factory.

    Yields
    ------
    None
        Control passes to the running application.
    """
    check_startup()
    engine = create_engine(get_database_settings())
    app.state.engine = engine
    app.state.sessionmaker = create_sessionmaker(engine)
    try:
        yield
    finally:
        await engine.dispose()


configure_logging()

app = FastAPI(
    title=_PYPROJECT["name"],
    version=_PYPROJECT["version"],
    description=_PYPROJECT["description"],
    lifespan=lifespan,
)

app.add_middleware(
    ConfiguredOriginsCORSMiddleware,
    allow_methods=ALLOWED_METHODS,
    allow_headers=ALLOWED_HEADERS,
)
# Added last, so it is the outermost one: it also logs the preflight requests that CORS answers.
app.add_middleware(RequestLoggingMiddleware)

app.include_router(api_router)


@app.get("/health", status_code=status.HTTP_200_OK)
async def get_health() -> dict[str, str]:
    """Report that the service is running.

    Returns
    -------
    dict[str, str]
        The status of the service, always ``{"status": "ok"}``.
    """
    return {"status": "ok"}
