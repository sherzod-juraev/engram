from __future__ import annotations

from datetime import UTC, datetime, timedelta
from unittest.mock import AsyncMock, patch
from uuid import UUID, uuid4

import jwt
import pytest
from argon2.exceptions import InvalidHashError
from pydantic import SecretStr

from engram.core.config import AuthSettings
from engram.core.security import (
    InvalidAccessTokenError,
    _hasher,
    create_access_token,
    decode_access_token,
    hash_password,
    verify_password,
)

# A key of 64 characters, so that even a token signed with HS512 raises no warning about the key.
KEY = "k" * 64
FUTURE = datetime.now(UTC) + timedelta(hours=1)


def make_settings(minutes: int = 60) -> AuthSettings:
    return AuthSettings(
        secret_key=SecretStr(KEY),
        algorithm="HS256",
        access_token_expire_minutes=minutes,
        registration_open=True,
    )


def encode(claims: dict[str, object], key: str = KEY, algorithm: str = "HS256") -> str:
    return jwt.encode(claims, key, algorithm=algorithm)


@pytest.mark.anyio
async def test_hash_is_argon2id_and_hides_the_password() -> None:
    password_hash = await hash_password("correct horse")

    assert password_hash.startswith("$argon2id$")
    assert "correct horse" not in password_hash


@pytest.mark.anyio
async def test_two_hashes_of_the_same_password_differ() -> None:
    assert await hash_password("correct horse") != await hash_password("correct horse")


@pytest.mark.anyio
async def test_correct_password_is_accepted() -> None:
    password_hash = await hash_password("correct horse")

    assert await verify_password("correct horse", password_hash) is True


@pytest.mark.anyio
async def test_wrong_password_is_refused() -> None:
    password_hash = await hash_password("correct horse")

    assert await verify_password("wrong horse", password_hash) is False


@pytest.mark.anyio
async def test_damaged_hash_is_an_error_not_a_wrong_password() -> None:
    with pytest.raises(InvalidHashError):
        await verify_password("correct horse", "not-a-hash")


@pytest.mark.anyio
async def test_hashing_and_verifying_run_in_a_thread_pool() -> None:
    with patch("engram.core.security.run_in_threadpool", new_callable=AsyncMock) as run:
        run.return_value = "a-hash"
        await hash_password("secret")
        run.assert_awaited_once_with(_hasher.hash, "secret")

        run.reset_mock(return_value=True)
        run.return_value = True
        await verify_password("secret", "a-hash")
        run.assert_awaited_once_with(_hasher.verify, "a-hash", "secret")


def test_token_gives_back_the_user_id() -> None:
    user_id = uuid4()

    token = create_access_token(user_id, 0, make_settings())

    assert decode_access_token(token, make_settings()) == (user_id, 0)


def test_token_has_the_claims_sub_ver_iat_and_exp() -> None:
    user_id = uuid4()

    token = create_access_token(user_id, 0, make_settings(minutes=30))
    claims = jwt.decode(token, KEY, algorithms=["HS256"])

    assert UUID(claims["sub"]) == user_id
    assert claims["exp"] - claims["iat"] == 30 * 60


def test_expired_token_is_refused() -> None:
    long_ago = datetime.now(UTC) - timedelta(hours=2)
    token = create_access_token(uuid4(), 0, make_settings(minutes=60), now=long_ago)

    with pytest.raises(InvalidAccessTokenError) as error:
        decode_access_token(token, make_settings())

    assert isinstance(error.value.__cause__, jwt.ExpiredSignatureError)


def test_token_with_a_wrong_signature_is_refused() -> None:
    token = encode({"sub": str(uuid4()), "exp": FUTURE}, key="x" * 64)

    with pytest.raises(InvalidAccessTokenError):
        decode_access_token(token, make_settings())


def test_token_with_another_algorithm_is_refused() -> None:
    token = encode({"sub": str(uuid4()), "exp": FUTURE}, algorithm="HS512")

    with pytest.raises(InvalidAccessTokenError):
        decode_access_token(token, make_settings())


def test_token_without_a_signature_is_refused() -> None:
    token = encode({"sub": str(uuid4()), "exp": FUTURE}, key="", algorithm="none")

    with pytest.raises(InvalidAccessTokenError):
        decode_access_token(token, make_settings())


def test_token_without_sub_is_refused() -> None:
    with pytest.raises(InvalidAccessTokenError):
        decode_access_token(encode({"exp": FUTURE}), make_settings())


def test_token_without_exp_is_refused() -> None:
    with pytest.raises(InvalidAccessTokenError):
        decode_access_token(encode({"sub": str(uuid4())}), make_settings())


def test_token_whose_sub_is_not_a_uuid_is_refused() -> None:
    with pytest.raises(InvalidAccessTokenError):
        decode_access_token(encode({"sub": "abc", "exp": FUTURE}), make_settings())


@pytest.mark.parametrize("token", ["", "not-a-token", "a.b.c"])
def test_malformed_token_is_refused(token: str) -> None:
    with pytest.raises(InvalidAccessTokenError):
        decode_access_token(token, make_settings())


def test_token_without_ver_has_the_version_zero() -> None:
    user_id = uuid4()

    token = encode({"sub": str(user_id), "exp": FUTURE})

    assert decode_access_token(token, make_settings()) == (user_id, 0)


@pytest.mark.parametrize("version", ["1", 1.5, True, None])
def test_token_whose_ver_is_not_a_whole_number_is_refused(version: object) -> None:
    token = encode({"sub": str(uuid4()), "ver": version, "exp": FUTURE})

    with pytest.raises(InvalidAccessTokenError):
        decode_access_token(token, make_settings())
