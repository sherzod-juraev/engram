"""Test the command of the administration: its arguments, its messages and its exit code."""

from __future__ import annotations

import pytest

from engram.features.admin import cli
from tests.helpers import PASSWORD, new_email


@pytest.mark.parametrize(
    ("action", "role", "message"),
    [("grant", True, "is now an admin"), ("revoke", False, "is no longer an admin")],
)
def test_the_action_sets_the_role(
    monkeypatch: pytest.MonkeyPatch, capsys, action: str, role: bool, message: str
) -> None:
    calls: list[tuple[str, bool]] = []

    async def fake_set_admin(session, email: str, *, is_admin: bool) -> bool:
        calls.append((email, is_admin))
        return True

    monkeypatch.setattr(cli, "set_admin", fake_set_admin)

    assert cli.main([action, "a@example.com"]) == 0
    assert calls == [("a@example.com", role)]
    assert message in capsys.readouterr().out


def test_an_unknown_email_gives_the_exit_code_one(capsys) -> None:
    """The whole command runs against the database, which has no account with this email."""
    email = new_email()

    assert cli.main(["grant", email]) == 1
    assert email in capsys.readouterr().err


def test_another_action_is_refused() -> None:
    with pytest.raises(SystemExit):
        cli.main(["delete", "a@example.com"])


def answer(monkeypatch: pytest.MonkeyPatch, *passwords: str) -> None:
    """Type these passwords when the command asks for them."""
    typed = iter(passwords)
    monkeypatch.setattr("getpass.getpass", lambda prompt: next(typed))


def test_create_makes_an_account_once(monkeypatch: pytest.MonkeyPatch, capsys) -> None:
    """The whole command runs against the database, and its second run finds the account."""
    email = new_email()
    answer(monkeypatch, PASSWORD, PASSWORD, PASSWORD, PASSWORD)

    assert cli.main(["create", email]) == 0
    assert cli.main(["create", email]) == 1

    output = capsys.readouterr()
    assert "was created" in output.out
    assert "already registered" in output.err
    assert PASSWORD not in output.out + output.err


@pytest.mark.parametrize(
    ("email", "first", "second", "message"),
    [
        ("a@example.com", "one password", "another password", "not the same"),
        ("a@example.com", "short", "short", "password:"),
        ("no-email", "long enough", "long enough", "email:"),
    ],
)
def test_create_refuses_bad_input_without_showing_the_password(
    monkeypatch: pytest.MonkeyPatch, capsys, email: str, first: str, second: str, message: str
) -> None:
    answer(monkeypatch, first, second)

    assert cli.main(["create", email]) == 1

    error = capsys.readouterr().err
    assert message in error
    assert first not in error
