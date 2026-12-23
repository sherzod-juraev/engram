from __future__ import annotations

from datetime import date

import pytest
from pydantic import ValidationError

from engram.features.legal.schemas import LegalRead
from engram.features.legal.service import current_version, get_legal_documents


def test_the_file_has_the_expected_documents() -> None:
    documents = get_legal_documents()

    assert documents.terms.title == "Terms of Service"
    assert documents.privacy.title == "Privacy Policy"


def test_the_current_version_is_a_real_date() -> None:
    """The pattern of the schema accepts ``2026-13-40``. This test does not."""
    assert date.fromisoformat(current_version()).isoformat() == get_legal_documents().version


def test_an_unknown_key_is_refused() -> None:
    data = get_legal_documents().model_dump()
    data["terms"]["sections"][0]["paragraph"] = ["A misspelled key."]

    with pytest.raises(ValidationError):
        LegalRead.model_validate(data)
