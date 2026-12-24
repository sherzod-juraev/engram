"""Test the command of the admin role: its arguments, its messages and its exit code."""

from __future__ import annotations

import pytest

from engram.features.admin import cli
from tests.helpers import new_email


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
