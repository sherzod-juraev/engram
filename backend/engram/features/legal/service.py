"""Read the legal documents from their file.

Other features ask for the version with ``current_version`` and do not read the file, so the
place of the documents can change without changing them.
"""

from __future__ import annotations

from functools import lru_cache
from pathlib import Path

from engram.features.legal.schemas import LegalRead

# The one place where the text and the version of the documents are written.
_DOCUMENTS_PATH = Path(__file__).with_name("documents.json")


@lru_cache
def get_legal_documents() -> LegalRead:
    """Read the documents and check their shape.

    The result is cached, because the file changes only with a new release of the application.

    Returns
    -------
    LegalRead
        Both documents and their version.

    Raises
    ------
    pydantic.ValidationError
        If the file does not have the shape of ``LegalRead``.
    """
    return LegalRead.model_validate_json(_DOCUMENTS_PATH.read_text(encoding="utf-8"))


def current_version() -> str:
    """Give the version of the documents that are in force.

    Returns
    -------
    str
        The version, written as ``YYYY-MM-DD``.
    """
    return get_legal_documents().version
