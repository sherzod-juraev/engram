"""Test the request body of the reviews feature."""

from __future__ import annotations

from typing import get_args

import pytest
from pydantic import ValidationError

from engram.features.reviews.schemas import GradeName, ReviewCreate
from engram.scheduler import Grade


def test_the_grade_names_of_the_request_are_the_names_of_the_scheduler_grades() -> None:
    """The request lists the same four names as ``Grade``, so a new grade cannot be forgotten."""
    assert set(get_args(GradeName)) == {member.name.lower() for member in Grade}


@pytest.mark.parametrize("member", list(Grade))
def test_a_name_becomes_the_member_of_the_scheduler_enum(member: Grade) -> None:
    """``to_grade`` gives the member whose name is the text of the request."""
    assert ReviewCreate.model_validate({"grade": member.name.lower()}).to_grade() is member


@pytest.mark.parametrize("grade", ["GOOD", "Good", "good ", "", "excellent", "4", 4, None])
def test_any_other_grade_is_refused(grade: object) -> None:
    """Only the four lowercase names pass: not another case, a number or ``null``."""
    with pytest.raises(ValidationError):
        ReviewCreate.model_validate({"grade": grade})


def test_the_grade_is_required() -> None:
    """A body without a grade is refused."""
    with pytest.raises(ValidationError):
        ReviewCreate.model_validate({})


@pytest.mark.parametrize("field", ["due", "ease_factor", "interval_days", "card_id", "now"])
def test_a_field_that_the_server_decides_is_refused(field: str) -> None:
    """The body has no other field, so the client cannot send the state or the moment."""
    with pytest.raises(ValidationError):
        ReviewCreate.model_validate({"grade": "good", field: "x"})
