from datetime import UTC, datetime

import pytest

from engram.scheduler import Grade, new_card, schedule

NOW = datetime(2026, 12, 18, 12, 0, tzinfo=UTC)


def test_schedule_is_not_implemented_yet():
    # This test is replaced by the SM-2 tests in the next issue.
    with pytest.raises(NotImplementedError):
        schedule(new_card(NOW), Grade.GOOD, NOW)
