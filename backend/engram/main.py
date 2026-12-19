"""Create the FastAPI application of engram and define its health endpoint.

The name, the version and the description of the application are read from ``pyproject.toml``.
"""

from __future__ import annotations

import tomllib
from pathlib import Path

from fastapi import FastAPI, status

# The name, the version and the description are written in pyproject.toml only. The file is read
# once, when the module is imported, so the API and pyproject.toml cannot disagree. The file must
# be copied next to the `engram` package when the application is deployed.
_PYPROJECT = tomllib.loads(
    (Path(__file__).parents[1] / "pyproject.toml").read_text(encoding="utf-8")
)["project"]
app = FastAPI(
    title=_PYPROJECT["name"], version=_PYPROJECT["version"], description=_PYPROJECT["description"]
)


@app.get("/health", status_code=status.HTTP_200_OK)
async def get_health() -> dict[str, str]:
    """Report that the service is running.

    Returns
    -------
    dict[str, str]
        The status of the service, always ``{"status": "ok"}``.
    """
    return {"status": "ok"}
