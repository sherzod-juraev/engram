from __future__ import annotations

from datetime import UTC, datetime, timedelta
from typing import Annotated
from uuid import UUID, uuid4

from fastapi import Depends, FastAPI, status
from fastapi.testclient import TestClient

from engram.core.config import get_auth_settings
from engram.core.dependencies import get_current_user_id
from engram.core.security import create_access_token

app = FastAPI()


@app.get("/whoami")
async def whoami(user_id: Annotated[UUID, Depends(get_current_user_id)]) -> dict[str, str]:
    return {"id": str(user_id)}


client = TestClient(app)


def test_valid_token_gives_the_user_id(write_config) -> None:
    write_config()
    user_id = uuid4()
    token = create_access_token(user_id, get_auth_settings())

    response = client.get("/whoami", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {"id": str(user_id)}


def test_missing_header_is_answered_with_401(write_config) -> None:
    write_config()

    response = client.get("/whoami")

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert response.headers["WWW-Authenticate"] == "Bearer"


def test_invalid_token_is_answered_with_401(write_config) -> None:
    write_config()

    response = client.get("/whoami", headers={"Authorization": "Bearer not-a-token"})

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert response.headers["WWW-Authenticate"] == "Bearer"


def test_expired_token_is_answered_with_401(write_config) -> None:
    write_config()
    long_ago = datetime.now(UTC) - timedelta(days=1)
    token = create_access_token(uuid4(), get_auth_settings(), now=long_ago)

    response = client.get("/whoami", headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == status.HTTP_401_UNAUTHORIZED
    assert response.headers["WWW-Authenticate"] == "Bearer"
