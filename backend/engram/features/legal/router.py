"""Expose the legal documents as an HTTP endpoint.

The endpoint needs no token, because a visitor has to read the documents before creating an
account.
"""

from __future__ import annotations

from fastapi import APIRouter

from engram.features.legal.schemas import LegalRead
from engram.features.legal.service import get_legal_documents

router = APIRouter(tags=["legal"])


@router.get("/legal", response_model=LegalRead)
async def read_legal() -> LegalRead:
    """Return the Terms of Service, the Privacy Policy and their version.

    Returns
    -------
    LegalRead
        Both documents and the version that they share.
    """
    return get_legal_documents()
